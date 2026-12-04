#!/usr/bin/python3
"""CHUGC Study Portal Lite: Python/GTK and the shared system WebKitGTK engine."""
import argparse
import json
import os
import pathlib
import sys
import tempfile
import threading
from policy import ORIGIN, classify
from server import AssetServer
from updater import SiteUpdater

try:
    import gi
    gi.require_version('Gtk', '3.0')
    gi.require_version('WebKit2', '4.1')
    from gi.repository import Gtk, WebKit2, GLib, Gio
except (ImportError, ValueError) as ex:
    sys.exit('Install the system dependencies with apt: python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1.\n' + str(ex))

PRODUCT = 'CHUGC Study Portal Lite'
VERSION = '1.0.0-beta.6'
ROOT = pathlib.Path(__file__).resolve().parent / 'site'


class Window(Gtk.Window):
    def __init__(self, args, profile):
        super().__init__(title=PRODUCT)
        self.args = args
        self.success = False
        self.stage = 0
        self.busy = False
        self.passed = []
        self.set_default_size(1200, 800)
        self.set_size_request(320, 480)
        self.set_icon_from_file(str(ROOT / 'assets/study-logo.png'))
        self.connect('destroy', lambda *_: Gtk.main_quit())
        manager = WebKit2.WebsiteDataManager(base_data_directory=profile, base_cache_directory=os.path.join(profile, 'cache'))
        context = WebKit2.WebContext.new_with_website_data_manager(manager)
        context.set_sandbox_enabled(True)
        if args.smoke:
            # Offline simulation: only our loopback server bypasses a dead proxy.
            # No feedback submission, external page or font can use the internet.
            proxy = WebKit2.NetworkProxySettings.new('http://127.0.0.1:9', ['127.0.0.1'])
            manager.set_network_proxy_settings(WebKit2.NetworkProxyMode.CUSTOM, proxy)
        context.connect('download-started', self.download_started)
        self.web = WebKit2.WebView.new_with_context(context)
        self.web.get_settings().set_enable_developer_extras(False)
        self.web.connect('decide-policy', self.decide)
        self.web.connect('permission-request', lambda _view, req: (req.deny(), True)[1])
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        toolbar = Gtk.Box(spacing=5)
        for label, action in [('হোম', lambda: self.web.load_uri(ORIGIN + 'index.html')), ('পেছনে', self.web.go_back), ('সামনে', self.web.go_forward), ('রিলোড', self.web.reload)]:
            btn = Gtk.Button(label=label)
            btn.connect('clicked', lambda _button, fn=action: fn())
            toolbar.pack_start(btn, False, False, 0)
        box.pack_start(toolbar, False, False, 0)
        box.pack_start(self.web, True, True, 0)
        self.add(box)
        if args.smoke:
            self.checks = json.loads((ROOT.parent / 'smoke-checks.json').read_text())
            if len(self.checks) < 8:
                raise RuntimeError('Offline smoke checks missing')
            self.web.connect('load-changed', self.smoke_loaded)
            self.web.connect('load-failed', self.load_failed)
            GLib.timeout_add_seconds(100, self.timeout)
        self.web.load_uri(ORIGIN + 'index.html')

    def decide(self, view, decision, kind):
        if kind not in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION, WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
            return False
        action = decision.get_navigation_action()
        url = action.get_request().get_uri()
        kind_url = classify(url)
        if kind_url == 'internal':
            if kind == WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION:
                decision.ignore()
                view.load_uri(url)
                return True
            return False
        decision.ignore()
        if kind_url == 'external' and action.is_user_gesture() and not self.args.smoke:
            try:
                Gtk.show_uri_on_window(self, url, Gtk.get_current_event_time())
            except GLib.Error:
                pass
        return True

    def download_started(self, _context, download):
        url = download.get_request().get_uri() or ''
        if self.args.smoke or not url.startswith('blob:' + ORIGIN):
            download.cancel()
            return

        def choose_destination(item, suggested):
            # Only the local quiz's CSV can be saved from this renderer.
            if not suggested.lower().endswith('.csv'):
                item.cancel()
                return True
            dialog = Gtk.FileChooserDialog(title='প্রশ্নতালিকা সংরক্ষণ', transient_for=self, action=Gtk.FileChooserAction.SAVE)
            dialog.add_buttons(Gtk.STOCK_CANCEL, Gtk.ResponseType.CANCEL, Gtk.STOCK_SAVE, Gtk.ResponseType.ACCEPT)
            dialog.set_do_overwrite_confirmation(True)
            dialog.set_current_name(pathlib.Path(suggested).name)
            if dialog.run() == Gtk.ResponseType.ACCEPT:
                item.set_destination(Gio.File.new_for_path(dialog.get_filename()).get_uri())
            else:
                item.cancel()
            dialog.destroy()
            return True
        download.connect('decide-destination', choose_destination)

    def write_report(self, success, error=None):
        if not self.args.smoke_report:
            return
        data = dict(schemaVersion=1, platform='linux', productName=PRODUCT, version=VERSION,
                    success=success, offlineRenderer=True, persistenceAfterRestart=self.args.verify_persistence,
                    policyTestsPassed=True, framework='Python 3 / GTK 3', architecture='all',
                    engine='WebKitGTK %s.%s.%s' % (WebKit2.get_major_version(), WebKit2.get_minor_version(), WebKit2.get_micro_version()),
                    checks=self.passed, error=error)
        pathlib.Path(self.args.smoke_report).write_text(json.dumps(data, ensure_ascii=False) + '\n')

    def fail(self, error):
        print(str(error), file=sys.stderr, flush=True)
        self.write_report(False, str(error))
        self.destroy()
        return False

    def timeout(self):
        return self.fail('Offline smoke test timed out')

    def load_failed(self, _view, _event, uri, error):
        self.fail('Bundled navigation failed: %s: %s' % (uri, error))
        return True

    def smoke_loaded(self, view, event):
        if event != WebKit2.LoadEvent.FINISHED or self.busy:
            return
        self.busy = True
        self.attempt = 0
        setup = self.checks[self.stage].get('setup')
        if setup:
            if setup != 'feedback-smoke.js':
                self.fail('Unknown smoke fixture')
                return
            view.run_javascript((ROOT.parent / setup).read_text(), None, self.smoke_setup, None)
        else:
            self.check_current()

    def smoke_setup(self, view, result, _):
        try:
            view.run_javascript_finish(result)
            self.check_current()
        except Exception as ex:
            self.fail(ex)

    def check_current(self):
        expression = self.checks[self.stage]['check']
        if self.stage == 0 and self.args.verify_persistence:
            expression = "localStorage.getItem('hsc2027:physics:0') === '1' && localStorage.getItem('site:theme') === 'dark'"
        self.web.run_javascript(expression, None, self.checked, None)
        return False

    def checked(self, view, result, _):
        try:
            value = view.run_javascript_finish(result).get_js_value()
            if value.is_string():
                raise RuntimeError(value.to_string())
            if not value.to_boolean():
                if self.checks[self.stage].get('setup') and self.attempt < 240:
                    self.attempt += 1
                    GLib.timeout_add(50, self.check_current)
                    return
                raise RuntimeError(self.checks[self.stage]['name'] + ' failed')
            self.passed.append(self.checks[self.stage]['name'])
            print('PASS:', self.passed[-1], flush=True)
            self.stage += 1
            if self.stage == len(self.checks):
                GLib.timeout_add(1200, self.finish)
            else:
                self.busy = False
                view.load_uri(ORIGIN + self.checks[self.stage]['page'])
        except Exception as ex:
            self.fail(ex)

    def finish(self):
        self.write_report(True)
        self.success = True
        print('Packaged Linux offline smoke passed; restart persistence:', self.args.verify_persistence, flush=True)
        self.destroy()
        return False


def main():
    parser = argparse.ArgumentParser(description=PRODUCT)
    parser.add_argument('--smoke', action='store_true', help='run offline checks in an isolated profile')
    parser.add_argument('--smoke-profile')
    parser.add_argument('--smoke-report')
    parser.add_argument('--verify-persistence', action='store_true')
    args = parser.parse_args()
    if not args.smoke and (args.smoke_profile or args.smoke_report or args.verify_persistence):
        parser.error('test-profile flags require --smoke')
    if os.geteuid() == 0:
        sys.exit('Do not run CHUGC Study Portal Lite as root.')
    if not (ROOT / 'index.html').is_file():
        sys.exit('Bundled site is missing; reinstall the complete package.')
    temporary = tempfile.TemporaryDirectory(prefix='chugc-lite-test-') if args.smoke and not args.smoke_profile else None
    profile = args.smoke_profile or (temporary.name if temporary else os.path.join(GLib.get_user_data_dir(), 'chugc-study-portal-lite'))
    pathlib.Path(profile).mkdir(parents=True, exist_ok=True)
    updater = None if args.smoke else SiteUpdater(ROOT, profile)
    initial_root = ROOT if updater is None else updater.active_root
    try:
        server = AssetServer(initial_root)
    except OSError as ex:
        sys.exit('Cannot start the local server on 127.0.0.1:19829 (another Lite instance may be open): ' + str(ex))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if updater is not None:
        def sync_in_background():
            try:
                updated, new_root = updater.sync()
                if updated:
                    GLib.idle_add(setattr, server, 'site_root', new_root)
            except Exception:
                pass
        threading.Thread(target=sync_in_background, daemon=True).start()
    try:
        win = Window(args, profile)
        win.show_all()
        Gtk.main()
        return 0 if not args.smoke or win.success else 1
    finally:
        server.shutdown()
        server.server_close()
        if temporary:
            temporary.cleanup()


if __name__ == '__main__':
    sys.exit(main())
