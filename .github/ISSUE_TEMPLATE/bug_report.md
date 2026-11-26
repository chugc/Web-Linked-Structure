---
name: সাইট বা অ্যাপে সমস্যা
description: সাইট, MCQ, ট্র্যাকার বা Android/Windows/Linux অ্যাপে ভুল বা সমস্যা জানাও
title: "[bug] "
labels: ["bug"]
body:
  - type: markdown
    attributes:
      value: |
        **নিরাপত্তার দুর্বলতা এখানে লিখো না।** [গোপন নিরাপত্তা রিপোর্ট](https://github.com/numb-netizen/Temp/security/advisories/new) ব্যবহার করো।
        Issue **সবার জন্য দৃশ্যমান**—নিজের বা অন্যের ফোন নম্বর, রোল, পাসওয়ার্ড, ট্র্যাকার ডেটা দিও না।
  - type: dropdown
    id: area
    attributes:
      label: কোথায় সমস্যা?
      options:
        - ওয়েবসাইট পেজ (web.chugc.workers.dev)
        - বাংলা / ICT MCQ
        - অধ্যায় ট্র্যাকার বা ফোকাস টাইমার
        - Android অ্যাপ
        - Windows Full অ্যাপ
        - Windows Lite অ্যাপ
        - Linux Full / Lite অ্যাপ
        - অন্য কিছু
    validations:
      required: true
  - type: input
    id: version
    attributes:
      label: সংস্করণ (অ্যাপ হলে)
      description: উদাহরণ — Full 1.0.0-beta.3 / Lite 1.0.0-beta.3 / ওয়েবসাইট
      placeholder: "1.0.0-beta.3"
  - type: input
    id: device
    attributes:
      label: ডিভাইস ও OS
      placeholder: "Android 13, Samsung A12 — অথবা Ubuntu 24.04, Windows 11 24H2"
  - type: textarea
    id: what
    attributes:
      label: কী হয়েছে?
      description: সংক্ষেপে লেখো। স্ক্রিনশট চাইলে Issue-এ যোগ করো (গোপন তথ্য কাটে দিয়ে)।
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: আবার কীভাবে হবে?
      placeholder: |
        1. …
        2. …
        3. …
  - type: checkboxes
    id: confirm
    attributes:
      label: নিশ্চিত করো
      options:
        - label: আমি কোনো পাসওয়ার্ড, token বা ব্যক্তিগত তথ্য লিখিনি।
          required: true
        - label: এটি নিরাপত্তা দুর্বলতার রিপোর্ট নয় (সেটির জন্য private route ব্যবহার করব)।
          required: true
