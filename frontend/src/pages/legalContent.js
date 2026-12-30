// Where people ask for help. Everyone can read what is written there.
export const SUPPORT = 'https://github.com/s4yush/codesphere/issues';

export const LEGAL = {
  privacy: {
    title: 'Privacy Policy',
    about: 'How CodeSphere collects, uses and protects your data.',
    updated: 'December 30, 2026',
    sections: [
      ['Where this applies', ['This policy covers the CodeSphere website and the CodeSphere app for phones.']],
      ['Information we collect', ['We collect your username, email address and a hashed password when you register.', 'If you sign in with Google, we receive your email address and the ID of your Google account from Google. We do not receive your Google password, contacts or files.', 'We store the code you submit, the results of running it and your mock tests, so we can show your history and progress.', 'We store what you write and vote for in discussions, whom you block and what you report. The person you block or report is not told who did it.', 'We store the notes you write on problems. Only you can see them on the site.', 'We store what you add to your profile: your name, country, city, company or school, a short text about you, your website, GitHub and LinkedIn names and a photo. All of it is optional. We keep only a small copy of the photo, without the place or the camera details that a picture file can contain.']],
      ['How we use it', ['To run your submissions and return results.', 'To show your solved problems, accuracy and rank.', 'To secure your account and prevent abuse.']],
      ['What others can see', ['Your username, photo, country, solved count and points on the leaderboard.', 'Your username, photo and country next to everything you post in discussions. Deleting a post removes it.', 'Your profile page with your activity, solved problems and what you wrote about yourself, unless you turn it off in Settings. Your email address is never shown.']],
      ['Sharing', ['We do not sell your personal data. We share data only with infrastructure providers needed to operate CodeSphere, or when required by law. If you use Google sign-in, Google learns that you logged in here. If the sign-up page shows a human check, Cloudflare runs it and processes technical data about your browser for that purpose.']],
      ['Retention and deletion', ['You can delete your account in Settings at any time. Your profile, submissions, notes, mock tests, discussions and comments are deleted at once, and copies in our backups within 30 days.']],
      ['Security', ['Passwords are stored as salted hashes. Submitted code runs in isolated containers with no network access and strict time and memory limits.']],
      ['Your rights', ['You can view, correct and delete your account data in Settings. For a copy of your data or anything else, contact us and we will respond within 30 days.']],
      ['Cookies and storage', ['We set one essential cookie to keep you signed in. It is HttpOnly, restricted to this site, and removed when you log out or after 24 hours.', 'While you sign in with Google, a second cookie protects the sign-in. It is removed when you return, or after 10 minutes.', 'Your browser also stores your editor settings, the size of the panels, light or dark mode, code drafts with earlier versions, and your cookie choice. This data stays on your device.', 'The app sets no cookies. It keeps you signed in with a key in the protected storage of your phone, for up to 90 days after you last opened it. It also keeps the pages you opened, so you can read them without a connection. Both are removed when you log out.', 'The daily reminder of the app is made on your phone. We do not learn about it.']],
      ['Analytics', ['The app does not count or track anything.', 'If you accept analytics, we count page views per page and per day. We store no cookies, no IP addresses and no user identifiers for this. If you choose essential only, nothing is counted. You can change your choice at any time with Cookie settings in the footer.']],
      ['Children', ['CodeSphere is not intended for children under 13, and we do not knowingly collect their data.']],
      ['Contact', [`Questions about this policy can be asked at ${SUPPORT}. Everyone can read that page, so do not write private information there.`]]
    ]
  },
  terms: {
    title: 'Terms and Conditions',
    about: 'The rules for using CodeSphere.',
    updated: 'December 30, 2026',
    sections: [
      ['Using the service', ['You must provide accurate registration details and keep your credentials private. You are responsible for activity under your account.']],
      ['Acceptable use', ['Do not attempt to break out of the code sandbox or attack the platform.', 'Do not submit code intended to harm the service or other users.', 'Do not scrape problems or use automated accounts to inflate ranks.']],
      ['Discussions', ['Be respectful, and post only what you have the right to share.', 'We do not tolerate hate, harassment, sexual content, spam or private information about other people.', 'You can report every discussion, comment and profile, and block people whose posts you do not want to see.', 'Use a profile photo that you have the right to use and that is fit for everyone.', 'Administrators remove what breaks these rules, and may block the account that posted it.']],
      ['Your code', ['You keep ownership of the code you submit. You allow us to store and execute it to provide the service.']],
      ['Problems and content', ['Problem statements and test cases are provided by CodeSphere and may not be republished without permission.']],
      ['Availability', ['We aim to keep the service running but do not guarantee uninterrupted access.']],
      ['Termination', ['You can delete your account at any time. We may suspend or remove accounts that break these terms.']],
      ['Disclaimer', ['The service is provided as is. We do not guarantee that it will be error free, and we are not liable for loss caused by its use.']],
      ['Changes', ['We may update these terms. Continued use after an update means you accept the new terms.']]
    ]
  },
  deletion: {
    title: 'Delete your account',
    about: 'How to delete your CodeSphere account and its data.',
    updated: 'December 30, 2026',
    sections: [
      ['How to do it', ['Log in on this website or in the CodeSphere app.', 'Open Settings and go to Delete account at the end of the page.', 'Confirm with your password. If you only sign in with Google, type your username instead.']],
      ['What is deleted', ['Your username, email address, password, photo and everything else in your profile.', 'Your submissions, notes, saved problems and mock tests.', 'Your discussions and comments, with the replies to them, and your votes and reports.']],
      ['When', ['All of this is deleted at once and cannot be brought back. Copies in our backups are gone within 30 days.']],
      ['If you cannot log in', [`Ask for help at ${SUPPORT}. Everyone can read that page, so write only your username there.`]]
    ]
  }
};
