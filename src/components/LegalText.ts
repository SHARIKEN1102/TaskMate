// Terms & Conditions and Privacy Policy text used inside the app.
// IMPORTANT: change YOUR-EMAIL@gmail.com to your real support email before you publish.
// When you change the wording in an important way, change TERMS_VERSION so everyone is asked to accept again.

export type LegalSection = { heading: string; paragraphs: string[] };

export const TERMS_VERSION = "2026-10-24";
export const LEGAL_UPDATED = "24 October 2026";
export const CONTACT_EMAIL = "YOUR-EMAIL@gmail.com";

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: "1. About TaskMate",
    paragraphs: [
      "TaskMate Zambia (\"TaskMate\", \"we\", \"us\") is an app and website that helps customers find independent local service professionals (\"pros\") such as plumbers, electricians, mechanics, painters, tailors and caterers.",
      "TaskMate only connects people. We are not the employer, agent or partner of any pro, and we are not a party to any job or agreement between a customer and a pro.",
    ],
  },
  {
    heading: "2. Who can use TaskMate",
    paragraphs: [
      "You must be 18 years or older to create an account.",
      "• Give true and complete information, and keep it up to date.",
      "• Keep one account per person and keep your password private.",
      "• You are responsible for everything done through your account. Tell us at once if you think someone else has used it.",
    ],
  },
  {
    heading: "3. Pro verification",
    paragraphs: [
      "Pros must send a photo of the front and back of their NRC and three live photos of their face. The TaskMate admin reviews these before a pro is marked as verified.",
      "The \"verified\" mark only means we checked those documents at that time. It is not a promise about a pro's skill, quality of work, licences, honesty or safety. Customers should always use their own judgement.",
      "We may refuse, remove or re-check a verification at any time.",
    ],
  },
  {
    heading: "4. How jobs work",
    paragraphs: [
      "Customers can send a request to one pro, post a task, or send a request to all nearby pros in a category. Pros can accept, decline or make an offer. When a customer chooses a pro, the job agreement is between that customer and that pro.",
      "• Prices, extra costs and payment are agreed directly between the customer and the pro.",
      "• TaskMate does not currently take payments or hold money for jobs. Never pay for work you have not seen unless you trust the person.",
      "• TaskMate is not responsible for the quality of work, delays, no-shows, damage, or payment disputes. Please try to settle problems with each other first, and tell us if someone behaves badly.",
    ],
  },
  {
    heading: "5. Your responsibilities",
    paragraphs: [
      "Customers: describe the job honestly, be available, give safe access, and pay what was agreed.",
      "Pros: only offer work you are able and allowed to do, hold any licence or permit the law requires, arrive on time, keep your price, work with care, and treat customers and their property with respect.",
      "Everyone: be polite, do not discriminate, and follow the law.",
    ],
  },
  {
    heading: "6. What is not allowed",
    paragraphs: [
      "• Fake names, fake or stolen documents, or pretending to be someone else.",
      "• Fraud, scams, asking for money for jobs you do not intend to do, or taking money and disappearing.",
      "• Harassment, threats, hate speech, sexual messages, or any abuse.",
      "• Illegal services, illegal goods, or anything unsafe.",
      "• Fake or paid reviews, or abusing the rating system.",
      "• Sharing other people's personal information without permission.",
      "• Spam, copying our data, or using bots.",
      "• Trying to break, hack, overload or get around the security of TaskMate, or looking for weaknesses without our written permission. Report any weakness you find to us instead.",
    ],
  },
  {
    heading: "7. Location, photos and messages",
    paragraphs: [
      "• When you use the app, it may ask for your phone's location. Customers' location is shared with a pro when a request is sent. For tasks, pros first see only an approximate area. The exact location is shared only after the customer chooses that pro.",
      "• A pro's live location is shared with the customer while the pro is on the way to the job.",
      "• Photos you upload (profile picture, job photos) must be yours or you must have permission to use them. You allow TaskMate to show them inside the app and website so the service can work.",
      "• Chat messages are stored. We may read reports, messages and photos when we need to investigate abuse, fraud or safety problems.",
    ],
  },
  {
    heading: "8. Reviews",
    paragraphs: [
      "Reviews must be honest and based on a real job. We may remove reviews that are false, abusive or against these terms.",
    ],
  },
  {
    heading: "9. Safety",
    paragraphs: [
      "TaskMate is not an emergency service. In an emergency, contact the local emergency services straight away.",
      "Take sensible care: tell someone where you are going, meet in safe places, and do not share your passwords or codes with anyone, including people who say they are from TaskMate.",
    ],
  },
  {
    heading: "10. Suspension and closing accounts",
    paragraphs: [
      "We may warn, suspend or remove an account if these terms are broken, if we suspect fraud, or if there is a safety risk. You can stop using TaskMate at any time and ask us to delete your account (see the Privacy Policy).",
    ],
  },
  {
    heading: "11. Changes to the service and these terms",
    paragraphs: [
      "TaskMate is provided as it is. It may sometimes be unavailable, have errors, or change. We may update these terms. When we do, we will ask you to accept the new version. If you do not agree, you should stop using TaskMate.",
    ],
  },
  {
    heading: "12. Limits on our responsibility",
    paragraphs: [
      "As far as the law allows, TaskMate is not responsible for what users do or fail to do, for the quality or safety of work, for injury, loss or damage that happens during or after a job, for payment disputes between users, or for losses that we could not reasonably have expected.",
      "Nothing in these terms takes away any right you have under Zambian law that cannot be limited.",
    ],
  },
  {
    heading: "13. Law that applies",
    paragraphs: [
      "These terms are governed by the laws of the Republic of Zambia. If we have a disagreement, please contact us first so we can try to sort it out. If we cannot, the courts of Zambia can decide it.",
    ],
  },
  {
    heading: "14. Contact us",
    paragraphs: [
      "Questions, reports or complaints: YOUR-EMAIL@gmail.com",
    ],
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: "1. Who we are",
    paragraphs: [
      "TaskMate Zambia (\"TaskMate\", \"we\", \"us\") runs the TaskMate app and website. We decide how your personal information is used, so we are the \"data controller\" under Zambia's Data Protection Act No. 3 of 2021.",
      "Contact: YOUR-EMAIL@gmail.com",
    ],
  },
  {
    heading: "2. What we collect",
    paragraphs: [
      "• Account details: your name, email address, phone number, role (customer or pro), and your password (stored in a protected, scrambled form by our login provider, so we cannot read it).",
      "• Profile: your profile picture, and for pros the trade, service area, rating and job photos.",
      "• Location: your phone's location when you search for pros, send a request or post a task, when a pro creates a listing, and a pro's live location while on the way to a job.",
      "• Pro verification: photos of the front and back of the NRC, and three live face photos.",
      "• Jobs: requests, tasks, offers, prices, chat messages, alerts, reviews and ratings.",
      "• Technical information: basic device and connection information that our service providers process to run the app and website.",
    ],
  },
  {
    heading: "3. Why we use it",
    paragraphs: [
      "• To create your account and log you in.",
      "• To show pros near you and connect customers with pros.",
      "• To check pros' identity and reduce fraud.",
      "• To send alerts, reset codes and job updates.",
      "• To keep chats, reviews and job records, and to handle reports and disputes.",
      "• To keep TaskMate safe and to meet legal duties.",
    ],
  },
  {
    heading: "4. Your consent",
    paragraphs: [
      "By creating an account and accepting these terms, you agree to us collecting and using your information as described here. You can withdraw consent by asking us to delete your account. Some information may be kept if the law or safety requires it.",
    ],
  },
  {
    heading: "5. Who can see what",
    paragraphs: [
      "• Customers can see a pro's name, trade, photo, rating, reviews, job photos and approximate distance.",
      "• Pros can see a customer's name, photo, request text and location as described in the Terms. Phone numbers are not shown to other users.",
      "• NRC photos and live face photos can only be seen by you and the TaskMate admin.",
      "• Chat messages can be seen by the two people in the chat, and by the TaskMate admin if needed to deal with a report or safety problem.",
    ],
  },
  {
    heading: "6. Service providers we use",
    paragraphs: [
      "We use trusted companies to run TaskMate. They process information for us only to provide their service:",
      "• Supabase: database, login and file storage.",
      "• Expo: delivering app updates.",
      "• Netlify: hosting the website.",
      "• OpenStreetMap: map pictures. Your device asks their servers for map tiles, so they can see your internet address.",
      "• Google Maps: only if you tap a directions button, which opens Google Maps.",
      "• An email service: to send password reset codes.",
      "Some of these companies keep data on servers outside Zambia. We choose providers that use security measures to protect it.",
    ],
  },
  {
    heading: "7. Sharing",
    paragraphs: [
      "We do not sell your personal information. We share it only as described above, with service providers, or when the law requires, or to protect someone's safety or to stop fraud.",
    ],
  },
  {
    heading: "8. Security",
    paragraphs: [
      "We protect your information with encrypted connections, private storage for identity documents, access rules in the database, and limited admin access. No system is perfectly secure. Please use a strong password, keep it private, and tell us straight away if you think your account or data has been exposed. If a data breach affects you, we will act and notify the people and authorities the law requires.",
    ],
  },
  {
    heading: "9. How long we keep it",
    paragraphs: [
      "We keep your information while your account is active. Verification photos are kept while a pro account is active and for as long as needed for safety, fraud checks or the law. When you ask us to delete your account, we will delete or anonymise your personal information within a reasonable time, except what we must keep for legal, safety or record-keeping reasons. Messages and reviews may be kept for records.",
    ],
  },
  {
    heading: "10. Your rights",
    paragraphs: [
      "You can ask us to: tell you what information we hold about you, correct it, delete it, or stop using it for certain purposes. Email us at YOUR-EMAIL@gmail.com and we will reply as soon as we can.",
      "You may also complain to Zambia's Office of the Data Protection Commissioner.",
    ],
  },
  {
    heading: "11. Children",
    paragraphs: [
      "TaskMate is only for people aged 18 and over. If we learn that someone under 18 has an account, we may remove it.",
    ],
  },
  {
    heading: "12. Changes",
    paragraphs: [
      "We may update this policy. When it changes in an important way, we will ask you to accept the new version.",
    ],
  },
  {
    heading: "13. Contact us",
    paragraphs: [
      "Privacy questions and requests: YOUR-EMAIL@gmail.com",
    ],
  },
];
