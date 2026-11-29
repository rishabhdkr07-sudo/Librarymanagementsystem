# LibraDesk — Library Management System

A browser-based library management project built with HTML, CSS, vanilla JavaScript and `localStorage`.

## Features
- Dashboard with total copies, available copies, members and currently issued books
- Add, edit, delete and search books
- Register, edit, delete and search members
- Issue books to members with issue and due dates
- Record book returns and show overdue loans
- Transaction history with filters
- Export transactions to CSV
- Responsive layout for desktop and mobile
- Data persists in the current browser using localStorage

## Run the project
1. Extract the ZIP file.
2. Open the `library_management_system` folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.
4. Start by exploring the sample books and members, then add your own records.

## Database information
The app stores its data in the browser's localStorage under the key:
`libradesk_database_v1`

This is client-side storage, not a server database. Data is specific to the browser profile and device. Clearing browser site data or using a different browser/device can remove or hide the saved records. Export transactions regularly if you need a separate copy.

## Project files
- `index.html` — page structure and forms
- `style.css` — layout, colours and responsive styling
- `script.js` — application logic, validation and localStorage operations
