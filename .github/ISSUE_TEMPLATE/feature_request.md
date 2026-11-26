---
name: নতুন বৈশিষ্ট্য বা তথ্য
description: নতুন পেজ, MCQ, রুটিন, ডিজাইন বা তথ্য যোগ করার অনুরোধ
title: "[feature] "
labels: ["enhancement"]
body:
  - type: markdown
    attributes:
      value: |
        শিক্ষার্থীদের জন্য কী উপকার হবে সেটা লিখো। **কোনো credential, পাসওয়ার্ড বা ব্যক্তিগত তথ্য দিও না।**
        সূত্র থাকলে (NCTB, বোর্ড, কলেজ নোটিশ) লিংক বা ছবির উৎস জানাও—যাচাই ছাড়া কিছুই মডেল-অনুমান থেকে যোগ করা হয় না।
  - type: textarea
    id: request
    attributes:
      label: কী যোগ বা বদলাতে চাও?
    validations:
      required: true
  - type: input
    id: source
    attributes:
      label: তথ্যসূত্র (থাকলে)
      placeholder: "সরকারি নোটিশ / পাঠ্যবই / বোর্ড সিলেবাসের লিংক"
  - type: dropdown
    id: scope
    attributes:
      label: কোথায় লাগবে?
      options:
        - সব ডিভাইস (ওয়েবসাইট)
        - শুধু অ্যাপ (Android / Windows / Linux)
        - শুধু একটি পেজ/বিষয়
    validations:
      required: true
  - type: checkboxes
    id: confirm
    attributes:
      label: নিশ্চিত করো
      options:
        - label: আমি কোনো পাসওয়ার্ড, token বা ব্যক্তিগত তথ্য লিখিনি।
          required: true
