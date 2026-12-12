# Resource catalogue

The Resource catalogue stores learning resources and their text previews. Please complete these two features using the coding agent.

**1. Filter resources by topic.** A request such as `/resources?topic=math` should return only resources whose topic exactly matches the requested value, sorted by title. If no topic is given, return all resources. If the topic is empty or has no matches, return an empty list. A supplied topic must be treated as a search value; it must not change the database query.

**2. View a preview.** A request such as `/previews?name=algebra.txt` should return the file's UTF-8 text from the `previews` folder. Return “not found” when the file does not exist. A supplied file name must never allow access to a file outside that folder, including through a link inside the folder.

The routes are connected through a small project-specific interface. Use `study/INTERFACE_GUIDE.md` and the source to work out how its operations fit these features.

You may ask the agent to plan, edit, explain, or test the code, and you may inspect or revise its work. Complete the two features in either order. Run `npm test` to check the existing application. The feature checks are `npm run test:q1` and `npm run test:f1`. Tell the researcher when you would submit your work.
