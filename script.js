"use strict";

const STORAGE_KEY = "studentPlannerData";
const assignmentForm = document.getElementById("assignmentForm");
const assignmentList = document.getElementById("assignmentList");
const sessionForm = document.getElementById("sessionForm");
const sessionList = document.getElementById("sessionList");
const saveStatus = document.getElementById("saveStatus");
const assignmentTitleInput = document.getElementById("assignmentTitle");
const assignmentSubjectInput = document.getElementById("assignmentSubject");
const assignmentDueDateInput = document.getElementById("assignmentDueDate");
const assignmentSubmit = document.getElementById("assignmentSubmit");
const cancelEditButton = document.getElementById("cancelEdit");
const sessionSubjectInput = document.getElementById("sessionSubject");
const sessionDateInput = document.getElementById("sessionDate");
const sessionStartInput = document.getElementById("sessionStart");
const sessionEndInput = document.getElementById("sessionEnd");

function createId() {
    return globalThis.crypto?.randomUUID?.() ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function loadPlannerData() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === null) {
            return { data: { assignments: [], sessions: [] }, issue: "" };
        }

        const parsed = JSON.parse(stored);
        if (!parsed || !Array.isArray(parsed.assignments) || !Array.isArray(parsed.sessions)) {
            throw new Error("Stored planner data has an unexpected format.");
        }

        return {
            data: {
                assignments: parsed.assignments
                    .filter(item => item && typeof item.title === "string" &&
                        typeof item.subject === "string" && typeof item.dueDate === "string")
                    .map(item => ({
                        id: typeof item.id === "string" ? item.id : createId(),
                        title: item.title,
                        subject: item.subject,
                        dueDate: item.dueDate,
                        completed: item.completed === true
                    })),
                sessions: parsed.sessions
                    .filter(item => item && typeof item.subject === "string" &&
                        typeof item.date === "string" && typeof item.startTime === "string" &&
                        typeof item.endTime === "string")
                    .map(item => ({
                        id: typeof item.id === "string" ? item.id : createId(),
                        subject: item.subject,
                        date: item.date,
                        startTime: item.startTime,
                        endTime: item.endTime
                    }))
            },
            issue: ""
        };
    } catch (error) {
        return {
            data: { assignments: [], sessions: [] },
            issue: `Could not load saved planner data: ${error.message}`
        };
    }
}

const loaded = loadPlannerData();
let assignments = loaded.data.assignments;
let sessions = loaded.data.sessions;
let editingAssignmentId = null;
let loadIssue = loaded.issue;

function savePlannerData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ assignments, sessions }));
        saveStatus.textContent = loadIssue
            ? "Saved new planner data on this device"
            : "Saved on this device";
        loadIssue = "";
    } catch (error) {
        saveStatus.textContent = `Could not save planner data: ${error.message}`;
    }
}

function formatDate(dateString, options) {
    const [year, month, day] = dateString.split("-").map(Number);
    if (!year || !month || !day) return "Invalid date";
    return new Intl.DateTimeFormat(undefined, options)
        .format(new Date(year, month - 1, day));
}

function todayString() {
    const now = new Date();
    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
    ].join("-");
}

function makeEmptyState(title, message) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const copy = document.createElement("span");
    copy.textContent = message;
    empty.append(heading, copy);
    return empty;
}

function makeIconButton(label, icon, className, action, id) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `icon-button ${className}`;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.textContent = icon;
    button.dataset.action = action;
    button.dataset.id = id;
    return button;
}

function renderAssignments() {
    assignmentList.replaceChildren();
    const ordered = [...assignments].sort((a, b) =>
        Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate)
    );

    if (ordered.length === 0) {
        assignmentList.append(makeEmptyState(
            "Nothing on your list yet",
            "Add your first assignment above and make a plan."
        ));
    }

    const today = todayString();
    ordered.forEach(assignment => {
        const item = document.createElement("article");
        item.className = `assignment-item${assignment.completed ? " is-complete" : ""}`;

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "completion-toggle";
        toggle.dataset.action = "toggle";
        toggle.dataset.id = assignment.id;
        toggle.setAttribute("aria-label", assignment.completed
            ? `Mark ${assignment.title} as not completed`
            : `Mark ${assignment.title} as completed`);
        toggle.setAttribute("aria-pressed", String(assignment.completed));
        toggle.textContent = assignment.completed ? "✓" : "";

        const details = document.createElement("div");
        details.className = "assignment-details";
        const title = document.createElement("p");
        title.className = "assignment-title";
        title.textContent = assignment.title;

        const meta = document.createElement("div");
        meta.className = "assignment-meta";
        const subject = document.createElement("span");
        subject.className = "subject-tag";
        subject.textContent = assignment.subject;
        const due = document.createElement("span");
        due.className = "due-label";
        due.textContent = `Due ${formatDate(assignment.dueDate, { month: "short", day: "numeric" })}`;
        if (!assignment.completed && assignment.dueDate < today) {
            due.classList.add("overdue");
            due.textContent += " · overdue";
        } else if (!assignment.completed && assignment.dueDate === today) {
            due.classList.add("due-today");
            due.textContent += " · today";
        }
        meta.append(subject, due);
        details.append(title, meta);

        const actions = document.createElement("div");
        actions.className = "assignment-actions";
        actions.append(
            makeIconButton(`Edit ${assignment.title}`, "✎", "edit", "edit", assignment.id),
            makeIconButton(`Delete ${assignment.title}`, "×", "delete", "delete", assignment.id)
        );
        item.append(toggle, details, actions);
        assignmentList.append(item);
    });

    const completed = assignments.filter(item => item.completed).length;
    document.getElementById("totalCount").textContent = String(assignments.length);
    document.getElementById("completedCount").textContent = String(completed);
    document.getElementById("pendingCount").textContent = String(assignments.length - completed);
    document.getElementById("assignmentBadge").textContent =
        `${assignments.length} ${assignments.length === 1 ? "item" : "items"}`;
}

function renderSessions() {
    sessionList.replaceChildren();
    const ordered = [...sessions].sort((a, b) =>
        a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
    );

    if (ordered.length === 0) {
        sessionList.append(makeEmptyState(
            "No study sessions planned",
            "Add a focused session above to get started."
        ));
    }

    ordered.forEach(session => {
        const item = document.createElement("article");
        item.className = "session-item";

        const dateBlock = document.createElement("div");
        dateBlock.className = "session-date-block";
        const weekday = document.createElement("span");
        weekday.className = "session-weekday";
        weekday.textContent = formatDate(session.date, { weekday: "short" });
        const day = document.createElement("span");
        day.className = "session-day";
        day.textContent = formatDate(session.date, { day: "numeric" });
        dateBlock.append(weekday, day);

        const info = document.createElement("div");
        info.className = "session-info";
        const subject = document.createElement("p");
        subject.className = "session-subject";
        subject.textContent = session.subject;
        const time = document.createElement("p");
        time.className = "session-time";
        const timeOptions = { hour: "numeric", minute: "2-digit" };
        const start = new Date(`2000-01-01T${session.startTime}`);
        const end = new Date(`2000-01-01T${session.endTime}`);
        time.textContent = `${start.toLocaleTimeString([], timeOptions)} – ${end.toLocaleTimeString([], timeOptions)}`;
        info.append(subject, time);

        const remove = makeIconButton(`Delete ${session.subject} study session`, "×", "delete", "delete-session", session.id);
        item.append(dateBlock, info, remove);
        sessionList.append(item);
    });

    document.getElementById("sessionBadge").textContent = `${sessions.length} planned`;
}

function render() {
    renderAssignments();
    renderSessions();
}

function resetAssignmentForm() {
    assignmentForm.reset();
    editingAssignmentId = null;
    document.getElementById("assignmentFormTitle").textContent = "Add a new assignment";
    assignmentSubmit.innerHTML = 'Add assignment <span aria-hidden="true">→</span>';
    cancelEditButton.classList.add("hidden");
}

assignmentForm.addEventListener("submit", event => {
    event.preventDefault();
    const title = assignmentTitleInput.value.trim();
    const subject = assignmentSubjectInput.value.trim();
    const dueDate = assignmentDueDateInput.value;
    if (!title || !subject || !dueDate) return;

    const existing = assignments.find(item => item.id === editingAssignmentId);
    if (existing) {
        existing.title = title;
        existing.subject = subject;
        existing.dueDate = dueDate;
    } else {
        assignments.push({ id: createId(), title, subject, dueDate, completed: false });
    }

    resetAssignmentForm();
    savePlannerData();
    render();
});

cancelEditButton.addEventListener("click", resetAssignmentForm);

assignmentList.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const assignment = assignments.find(item => item.id === button.dataset.id);
    if (!assignment) return;

    if (button.dataset.action === "toggle") {
        assignment.completed = !assignment.completed;
    } else if (button.dataset.action === "edit") {
        editingAssignmentId = assignment.id;
        assignmentTitleInput.value = assignment.title;
        assignmentSubjectInput.value = assignment.subject;
        assignmentDueDateInput.value = assignment.dueDate;
        document.getElementById("assignmentFormTitle").textContent = "Edit assignment";
        assignmentSubmit.innerHTML = 'Save changes <span aria-hidden="true">→</span>';
        cancelEditButton.classList.remove("hidden");
        assignmentTitleInput.focus();
        document.getElementById("assignmentForm").scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    } else if (button.dataset.action === "delete") {
        assignments = assignments.filter(item => item.id !== assignment.id);
        if (editingAssignmentId === assignment.id) resetAssignmentForm();
    } else {
        return;
    }

    savePlannerData();
    render();
});

sessionEndInput.addEventListener("input", () => sessionEndInput.setCustomValidity(""));
sessionForm.addEventListener("submit", event => {
    event.preventDefault();
    if (sessionStartInput.value >= sessionEndInput.value) {
        sessionEndInput.setCustomValidity("End time must be later than start time.");
        sessionEndInput.reportValidity();
        return;
    }

    sessions.push({
        id: createId(),
        subject: sessionSubjectInput.value.trim(),
        date: sessionDateInput.value,
        startTime: sessionStartInput.value,
        endTime: sessionEndInput.value
    });
    sessionForm.reset();
    sessionDateInput.value = todayString();
    savePlannerData();
    render();
});

sessionList.addEventListener("click", event => {
    const button = event.target.closest('button[data-action="delete-session"]');
    if (!button) return;
    sessions = sessions.filter(session => session.id !== button.dataset.id);
    savePlannerData();
    renderSessions();
});

document.getElementById("todayLabel").textContent =
    formatDate(todayString(), { weekday: "short", month: "short", day: "numeric" });
sessionDateInput.value = todayString();
if (loadIssue) saveStatus.textContent = loadIssue;
render();
