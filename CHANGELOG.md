# Changes

## 1.1.0 (2026-12-30)

The first release: a complete website and phone app for practicing coding questions, which you can also run on your own server.

### For people who practice

- **Seven languages.** C, C++, Java, Python, JavaScript, Go and Rust, in an editor in the browser. Run your code on the samples or on your own input, then submit it against the hidden tests.
- **Runtime and memory.** Every accepted solution shows both numbers, measured inside the container, and how many other solutions in the same language it beats.
- **Ways to practice.** A roadmap with 13 topics, mock tests with a clock, a question of the day, filters, tags, saved questions, hints and editorials.
- **Discuss.** Posts and replies with code blocks, votes and search, for the whole site and for every question. You can report posts and block people.
- **Profiles.** A profile photo, a username of your choice, name, country flag, company or school, links, badges and a year of activity.
- **Leaderboard.** For the week, the month and all time, worldwide or for one country.
- **Accounts.** Sign-up by email or with Google. You can delete your account with all its data at any time.
- **On your phone.** An editor with a row of keys for brackets and operators, and an app for Android and the iPhone with a daily reminder and questions that stay readable without a connection.
- Dark and light mode, on computers and phones.

### For people who run a site

- One script sets up a server with HTTPS, database, website and code runner.
- Finished images of the backend and the frontend are on GitHub Packages. One image fits every domain.
- An admin area to write, import and check questions, look after users, discussions and reports, and see page views.
- Submitted code runs in a new container for every test, without network or root and with limits on memory, CPU, time and output.
- Scripts for backup, restore and a security check.

### Good to know

- A new site starts with 4 example questions. Add your own in the admin area or import them as JSON.
- The app is not in Google Play or the App Store yet. For Android it can be downloaded from the website of whoever runs it.
- The images are for `linux/amd64`. On other processors, build them from the code.

### Images

```
ghcr.io/s4yush/codesphere-backend:1.1.0
ghcr.io/s4yush/codesphere-frontend:1.1.0
```

How to install: [README](https://github.com/s4yush/codesphere/blob/v1.1.0/README.md#put-it-on-a-server)

The tag `v1.0.0` has no release and no images, because publishing them failed. Use 1.1.0.
