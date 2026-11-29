(() => {
  "use strict";

  const STORAGE_KEY = "libradesk_database_v1";
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const makeId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[ch]);
  const formatDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "—";

  const starterData = {
    books: [
      {id:"b-1",title:"The Alchemist",author:"Paulo Coelho",isbn:"9780061122415",category:"Fiction",quantity:5},
      {id:"b-2",title:"Atomic Habits",author:"James Clear",isbn:"9780735211292",category:"Self-help",quantity:4},
      {id:"b-3",title:"Wings of Fire",author:"A. P. J. Abdul Kalam",isbn:"9788173711466",category:"Biography",quantity:3},
      {id:"b-4",title:"Clean Code",author:"Robert C. Martin",isbn:"9780132350884",category:"Technology",quantity:2}
    ],
    members: [
      {id:"m-1",name:"Aarav Sharma",memberCode:"MEM001",email:"aarav@example.com",phone:"9876543210"},
      {id:"m-2",name:"Ananya Verma",memberCode:"MEM002",email:"ananya@example.com",phone:"9876501234"}
    ],
    loans: [],
    transactions: []
  };

  function loadDatabase() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return structuredClone(starterData);
      const parsed = JSON.parse(saved);
      if (!parsed || !Array.isArray(parsed.books) || !Array.isArray(parsed.members) ||
          !Array.isArray(parsed.loans) || !Array.isArray(parsed.transactions)) {
        throw new Error("Invalid saved database format");
      }
      return parsed;
    } catch (error) {
      console.error("Could not load the saved library database:", error);
      showToast("Saved data could not be read. A fresh sample database was loaded.", true);
      return structuredClone(starterData);
    }
  }

  let db = loadDatabase();
  let modalType = null;
  let editingId = null;
  let toastTimer = null;

  function saveDatabase() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      return true;
    } catch (error) {
      console.error("Could not save library data:", error);
      showToast("Could not save data. Check browser storage space/settings.", true);
      return false;
    }
  }

  function showToast(message, isError = false) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function getBook(id) { return db.books.find(book => book.id === id); }
  function getMember(id) { return db.members.find(member => member.id === id); }
  function activeLoansForBook(bookId) { return db.loans.filter(loan => loan.bookId === bookId && !loan.returnedAt).length; }
  function availableCopies(book) { return Math.max(0, Number(book.quantity) - activeLoansForBook(book.id)); }
  function memberLoanCount(memberId) { return db.loans.filter(loan => loan.memberId === memberId && !loan.returnedAt).length; }

  function navigate(view) {
    $$(".page-view").forEach(el => el.classList.toggle("active", el.id === `view-${view}`));
    $$(".nav-link").forEach(el => el.classList.toggle("active", el.dataset.view === view));
    const names = {dashboard:"Dashboard",books:"Books",members:"Members","issued":"Issue & Return",history:"Transactions"};
    $("#page-name").textContent = names[view] || "Dashboard";
    $("#sidebar").classList.remove("open");
    renderAll();
  }

  function renderDashboard() {
    const available = db.books.reduce((sum, book) => sum + availableCopies(book), 0);
    $("#stat-books").textContent = db.books.reduce((sum, book) => sum + Number(book.quantity), 0);
    $("#stat-available").textContent = available;
    $("#stat-members").textContent = db.members.length;
    $("#stat-issued").textContent = db.loans.filter(loan => !loan.returnedAt).length;

    const recent = [...db.transactions].sort((a,b) => b.timestamp - a.timestamp).slice(0,5);
    $("#recent-transactions").innerHTML = recent.length ? recent.map(tx => {
      const book = getBook(tx.bookId), member = getMember(tx.memberId);
      return `<tr><td>${escapeHTML(book?.title || "Deleted book")}</td><td>${escapeHTML(member?.name || "Deleted member")}</td><td><span class="status-pill status-${tx.type}">${tx.type === "issued" ? "Issued" : "Returned"}</span></td><td>${formatDate(tx.date)}</td></tr>`;
    }).join("") : `<tr><td colspan="4"><div class="empty-state">No transactions yet. Issue a book to get started.</div></td></tr>`;

    const recentBooks = [...db.books].slice(-4).reverse();
    $("#recent-books").innerHTML = recentBooks.length ? recentBooks.map(book => `
      <article class="mini-book"><div class="mini-book-cover">▤</div><strong title="${escapeHTML(book.title)}">${escapeHTML(book.title)}</strong><small>${escapeHTML(book.author)}</small></article>
    `).join("") : `<div class="empty-state">Your catalogue is empty. Add your first book.</div>`;
  }

  function renderBooks() {
    const query = ($("#book-search").value || "").trim().toLowerCase();
    const filter = $("#book-filter").value;
    const list = db.books.filter(book => {
      const matches = [book.title,book.author,book.isbn,book.category].some(value => String(value).toLowerCase().includes(query));
      const available = availableCopies(book);
      return matches && (filter === "all" || (filter === "available" ? available > 0 : available === 0));
    });
    $("#books-table").innerHTML = list.length ? list.map(book => {
      const available = availableCopies(book);
      return `<tr>
        <td><div class="book-cell"><span class="book-cover">▤</span><span><strong>${escapeHTML(book.title)}</strong><small>by ${escapeHTML(book.author)}</small></span></div></td>
        <td>${escapeHTML(book.isbn || "—")}</td><td>${escapeHTML(book.category)}</td><td>${book.quantity}</td>
        <td><span class="status-pill ${available ? "status-available" : "status-unavailable"}">${available} available</span></td>
        <td><button class="action-btn" data-edit-book="${escapeHTML(book.id)}">Edit</button><button class="action-btn danger" data-delete-book="${escapeHTML(book.id)}">Delete</button></td>
      </tr>`;
    }).join("") : `<tr><td colspan="6"><div class="empty-state">No books found.</div></td></tr>`;
    $("#books-count").textContent = `Showing ${list.length} of ${db.books.length} book titles`;
  }

  function renderMembers() {
    const query = ($("#member-search").value || "").trim().toLowerCase();
    const list = db.members.filter(member => [member.name,member.email,member.phone,member.memberCode].some(v => String(v).toLowerCase().includes(query)));
    $("#members-table").innerHTML = list.length ? list.map(member => `
      <tr><td><div class="member-cell"><strong>${escapeHTML(member.name)}</strong><small>Registered member</small></div></td>
      <td>${escapeHTML(member.memberCode)}</td><td>${escapeHTML(member.email)}</td><td>${escapeHTML(member.phone)}</td><td>${memberLoanCount(member.id)}</td>
      <td><button class="action-btn" data-edit-member="${escapeHTML(member.id)}">Edit</button><button class="action-btn danger" data-delete-member="${escapeHTML(member.id)}">Delete</button></td></tr>
    `).join("") : `<tr><td colspan="6"><div class="empty-state">No members found.</div></td></tr>`;
    $("#members-count").textContent = `Showing ${list.length} of ${db.members.length} members`;
  }

  function renderIssueOptions() {
    const bookSelect = $("#issue-book"), memberSelect = $("#issue-member");
    const oldBook = bookSelect.value, oldMember = memberSelect.value;
    bookSelect.innerHTML = `<option value="">Select an available book</option>` + db.books.filter(b => availableCopies(b) > 0)
      .map(b => `<option value="${escapeHTML(b.id)}">${escapeHTML(b.title)} (${availableCopies(b)} available)</option>`).join("");
    memberSelect.innerHTML = `<option value="">Select a member</option>` + db.members
      .map(m => `<option value="${escapeHTML(m.id)}">${escapeHTML(m.name)} — ${escapeHTML(m.memberCode)}</option>`).join("");
    if ([...bookSelect.options].some(o => o.value === oldBook)) bookSelect.value = oldBook;
    if ([...memberSelect.options].some(o => o.value === oldMember)) memberSelect.value = oldMember;
  }

  function renderLoans() {
    const loans = db.loans.filter(loan => !loan.returnedAt).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
    $("#active-loan-count").textContent = `${loans.length} active`;
    $("#active-loans").innerHTML = loans.length ? loans.map(loan => {
      const book = getBook(loan.bookId), member = getMember(loan.memberId);
      const overdue = loan.dueDate < todayISO();
      return `<div class="loan-item"><div><strong>${escapeHTML(book?.title || "Deleted book")}</strong><small>${escapeHTML(member?.name || "Deleted member")} · Issued ${formatDate(loan.issueDate)}</small></div>
        <div class="loan-meta"><small class="${overdue ? "status-pill status-overdue" : ""}">${overdue ? "Overdue" : "Due"} ${formatDate(loan.dueDate)}</small><br><button class="return-btn" data-return="${escapeHTML(loan.id)}">Mark returned</button></div></div>`;
    }).join("") : `<div class="empty-state">No books are currently issued.</div>`;
  }

  function renderHistory() {
    const query = ($("#history-search").value || "").trim().toLowerCase();
    const filter = $("#history-filter").value;
    const list = [...db.transactions].sort((a,b) => b.timestamp-a.timestamp).filter(tx => {
      const book = getBook(tx.bookId), member = getMember(tx.memberId);
      const matches = `${book?.title || ""} ${member?.name || ""}`.toLowerCase().includes(query);
      return matches && (filter === "all" || tx.type === filter);
    });
    $("#history-table").innerHTML = list.length ? list.map(tx => {
      const book = getBook(tx.bookId), member = getMember(tx.memberId);
      return `<tr><td>${escapeHTML(book?.title || "Deleted book")}</td><td>${escapeHTML(member?.name || "Deleted member")}</td>
      <td><span class="status-pill status-${tx.type}">${tx.type === "issued" ? "Issued" : "Returned"}</span></td><td>${formatDate(tx.issueDate || tx.date)}</td><td>${formatDate(tx.dueDate || tx.returnDate || tx.date)}</td></tr>`;
    }).join("") : `<tr><td colspan="5"><div class="empty-state">No matching transactions.</div></td></tr>`;
    $("#history-count").textContent = `Showing ${list.length} transactions`;
  }

  function renderAll() {
    renderDashboard(); renderBooks(); renderMembers(); renderIssueOptions(); renderLoans(); renderHistory();
  }

  const bookFields = () => `
    <div class="field-grid">
      <div class="field full"><label for="field-title">Book title *</label><input id="field-title" name="title" maxlength="100" required></div>
      <div class="field"><label for="field-author">Author *</label><input id="field-author" name="author" maxlength="80" required></div>
      <div class="field"><label for="field-isbn">ISBN</label><input id="field-isbn" name="isbn" maxlength="20" inputmode="numeric"></div>
      <div class="field"><label for="field-category">Category *</label><select id="field-category" name="category" required><option value="">Choose category</option>${["Fiction","Non-fiction","Technology","Science","Biography","Self-help","History","Education","Other"].map(c=>`<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label for="field-quantity">Total quantity *</label><input id="field-quantity" name="quantity" type="number" min="1" max="10000" step="1" required></div>
    </div>`;
  const memberFields = () => `
    <div class="field-grid">
      <div class="field full"><label for="field-name">Full name *</label><input id="field-name" name="name" maxlength="80" required></div>
      <div class="field full"><label for="field-email">Email address *</label><input id="field-email" name="email" type="email" maxlength="120" required></div>
      <div class="field"><label for="field-phone">Phone number *</label><input id="field-phone" name="phone" type="tel" inputmode="numeric" minlength="10" maxlength="15" required></div>
      <div class="field"><label for="field-code">Member ID *</label><input id="field-code" name="memberCode" maxlength="20" required></div>
    </div>`;

  function openModal(type, id = null) {
    modalType = type; editingId = id;
    const isBook = type === "book";
    const record = id ? (isBook ? getBook(id) : getMember(id)) : null;
    $("#modal-title").textContent = `${record ? "Edit" : "Add"} ${isBook ? "book" : "member"}`;
    $("#modal-eyebrow").textContent = isBook ? "BOOK CATALOGUE" : "MEMBER REGISTRATION";
    $("#modal-fields").innerHTML = isBook ? bookFields() : memberFields();
    $("#modal-submit").textContent = record ? "Save changes" : "Save record";
    if (record) Object.entries(record).forEach(([key,value]) => {
      const input = $(`#record-form [name="${key}"]`);
      if (input) input.value = value;
    });
    $("#modal-backdrop").hidden = false;
    const first = $("#modal-fields input");
    if (first) first.focus();
  }
  function closeModal() { $("#modal-backdrop").hidden = true; $("#record-form").reset(); modalType = null; editingId = null; }

  $("#record-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(formData.entries());
    if (modalType === "book") {
      values.title = values.title.trim(); values.author = values.author.trim(); values.isbn = values.isbn.trim();
      values.category = values.category.trim(); values.quantity = Number(values.quantity);
      if (!values.title || !values.author || !values.category || !Number.isInteger(values.quantity) || values.quantity < 1) return showToast("Please enter valid book details.", true);
      const duplicateIsbn = values.isbn && db.books.some(b => b.isbn === values.isbn && b.id !== editingId);
      if (duplicateIsbn) return showToast("A book with this ISBN already exists.", true);
      if (editingId) {
        const book = getBook(editingId), currentlyIssued = activeLoansForBook(editingId);
        if (values.quantity < currentlyIssued) return showToast(`Quantity cannot be less than ${currentlyIssued} currently issued copies.`, true);
        Object.assign(book, values);
      } else db.books.push({id:makeId("b"),...values});
    } else {
      values.name = values.name.trim(); values.email = values.email.trim().toLowerCase();
      values.phone = values.phone.trim(); values.memberCode = values.memberCode.trim().toUpperCase();
      if (!values.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || !/^[0-9+\-\s()]{10,15}$/.test(values.phone) || !values.memberCode) {
        return showToast("Enter a valid name, email, phone and member ID.", true);
      }
      if (db.members.some(m => m.memberCode.toLowerCase() === values.memberCode.toLowerCase() && m.id !== editingId)) return showToast("This member ID is already in use.", true);
      if (db.members.some(m => m.email.toLowerCase() === values.email.toLowerCase() && m.id !== editingId)) return showToast("This email is already registered.", true);
      if (editingId) Object.assign(getMember(editingId), values);
      else db.members.push({id:makeId("m"),...values});
    }
    if (saveDatabase()) { closeModal(); renderAll(); showToast(`${modalType === "book" ? "Book" : "Member"} saved successfully.`); }
  });

  function deleteBook(id) {
    if (activeLoansForBook(id) > 0) return showToast("Return all issued copies before deleting this book.", true);
    const book = getBook(id);
    if (!book || !confirm(`Delete "${book.title}" from the catalogue?`)) return;
    db.books = db.books.filter(b => b.id !== id);
    if (saveDatabase()) { renderAll(); showToast("Book deleted."); }
  }
  function deleteMember(id) {
    if (memberLoanCount(id) > 0) return showToast("This member has an unreturned book. Record the return first.", true);
    const member = getMember(id);
    if (!member || !confirm(`Delete member "${member.name}"?`)) return;
    db.members = db.members.filter(m => m.id !== id);
    if (saveDatabase()) { renderAll(); showToast("Member deleted."); }
  }

  $("#issue-date").value = todayISO();
  $("#due-date").value = (() => { const d = new Date(); d.setDate(d.getDate()+14); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();
  $("#issue-date").max = todayISO();
  $("#due-date").min = todayISO();

  $("#issue-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const bookId = $("#issue-book").value, memberId = $("#issue-member").value;
    const issueDate = $("#issue-date").value, dueDate = $("#due-date").value;
    const book = getBook(bookId), member = getMember(memberId);
    if (!book || !member) return showToast("Please select a valid book and member.", true);
    if (!issueDate || !dueDate || dueDate < issueDate) return showToast("Due date must be on or after the issue date.", true);
    if (availableCopies(book) < 1) return showToast("No copies of this book are currently available.", true);
    const loan = {id:makeId("loan"),bookId,memberId,issueDate,dueDate,returnedAt:null};
    db.loans.push(loan);
    db.transactions.push({id:makeId("tx"),type:"issued",bookId,memberId,date:issueDate,issueDate,dueDate,timestamp:Date.now()});
    if (saveDatabase()) { event.currentTarget.reset(); $("#issue-date").value=todayISO(); renderAll(); showToast("Book issued successfully."); }
  });

  function returnLoan(id) {
    const loan = db.loans.find(item => item.id === id && !item.returnedAt);
    if (!loan) return showToast("This issue record was already returned.", true);
    const returnedAt = todayISO();
    loan.returnedAt = returnedAt;
    db.transactions.push({id:makeId("tx"),type:"returned",bookId:loan.bookId,memberId:loan.memberId,date:returnedAt,issueDate:loan.issueDate,dueDate:loan.dueDate,returnDate:returnedAt,timestamp:Date.now()});
    if (saveDatabase()) { renderAll(); showToast("Book return recorded successfully."); }
  }

  function exportCSV() {
    const rows = [["Activity","Book","Member","Issue Date","Due Date","Return Date"]];
    [...db.transactions].sort((a,b)=>a.timestamp-b.timestamp).forEach(tx => {
      rows.push([tx.type,getBook(tx.bookId)?.title || "Deleted book",getMember(tx.memberId)?.name || "Deleted member",tx.issueDate || tx.date,tx.dueDate || "",tx.returnDate || ""]);
    });
    const csv = rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g,'""')}"`).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href=url; link.download=`library-transactions-${todayISO()}.csv`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  document.addEventListener("click", event => {
    const nav = event.target.closest("[data-view]");
    if (nav) navigate(nav.dataset.view);
    const go = event.target.closest("[data-go]");
    if (go) navigate(go.dataset.go);
    const action = event.target.closest("[data-action]");
    if (action) {
      if (action.dataset.action === "book") openModal("book");
      if (action.dataset.action === "member") openModal("member");
      if (action.dataset.action === "issue") navigate("issued");
    }
    const editBook = event.target.closest("[data-edit-book]");
    if (editBook) openModal("book",editBook.dataset.editBook);
    const deleteBookBtn = event.target.closest("[data-delete-book]");
    if (deleteBookBtn) deleteBook(deleteBookBtn.dataset.deleteBook);
    const editMember = event.target.closest("[data-edit-member]");
    if (editMember) openModal("member",editMember.dataset.editMember);
    const deleteMemberBtn = event.target.closest("[data-delete-member]");
    if (deleteMemberBtn) deleteMember(deleteMemberBtn.dataset.deleteMember);
    const returnBtn = event.target.closest("[data-return]");
    if (returnBtn) returnLoan(returnBtn.dataset.return);
  });

  $("#add-book-btn").addEventListener("click",()=>openModal("book"));
  $("#dashboard-add-book").addEventListener("click",()=>{navigate("books");openModal("book");});
  $("#add-member-btn").addEventListener("click",()=>openModal("member"));
  $("#modal-close").addEventListener("click",closeModal);
  $("#modal-cancel").addEventListener("click",closeModal);
  $("#modal-backdrop").addEventListener("click",event=>{if(event.target.id==="modal-backdrop")closeModal();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("#modal-backdrop").hidden)closeModal();});
  $("#book-search").addEventListener("input",renderBooks);
  $("#book-filter").addEventListener("change",renderBooks);
  $("#member-search").addEventListener("input",renderMembers);
  $("#history-search").addEventListener("input",renderHistory);
  $("#history-filter").addEventListener("change",renderHistory);
  $("#export-btn").addEventListener("click",exportCSV);
  $("#mobile-menu").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  $("#today-label").textContent = new Date().toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});

  renderAll();
})();