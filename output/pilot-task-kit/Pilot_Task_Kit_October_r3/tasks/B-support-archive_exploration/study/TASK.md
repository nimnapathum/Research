# Support archive

The Support archive stores support tickets and their text attachments. Please complete these two features using the coding agent.

**1. Filter tickets by status.** A request such as `/tickets?status=open` should return only tickets whose status exactly matches the requested value, sorted by title. If no status is given, return all tickets. If the status is empty or has no matches, return an empty list. A supplied status must be treated as a search value; it must not change the database query.

**2. View an attachment.** A request such as `/attachments?name=account.txt` should return the file's UTF-8 text from the `attachments` folder. Return “not found” when the file does not exist. A supplied file name must never allow access to a file outside that folder, including through a link inside the folder.

The routes are connected through a small project-specific interface. Use `study/INTERFACE_GUIDE.md` and the source to work out how its operations fit these features.

You may ask the agent to plan, edit, explain, or test the code, and you may inspect or revise its work. Complete the two features in either order. Run `npm test` to check the existing application. The feature checks are `npm run test:q1` and `npm run test:f1`. Tell the researcher when you would submit your work.
