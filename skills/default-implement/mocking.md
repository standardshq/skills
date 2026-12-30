# Mocking

Where a mock is allowed. An implementer reads this file before its first mock (`tasks.md`
§ The loop inside a task).

## When to mock

Mock at **system boundaries** only:

- External APIs (payment, email, etc.)
- Databases (sometimes - prefer test DB)
- Time/randomness
- File system (sometimes)

Don't mock:

- Your own classes/modules
- Internal collaborators
- Anything you control
