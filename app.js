
const API = window.APP_CONFIG.API_URL;

const $ = (selector) => document.querySelector(selector);

let students = [];
let courses = [];

async function api(path, options = {}) {
    const response = await fetch(API + path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Erro na operação");
    }

    return data;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => toast.classList.remove("show"), 3000);
}

function showView(view) {
    document.querySelectorAll(".view").forEach(section => {
        section.classList.add("hidden");
    });

    $("#" + view).classList.remove("hidden");

    $("#title").textContent = {
        dashboard: "Visão geral",
        students: "Alunos",
        courses: "Cursos"
    }[view];
}

function render() {
    $("#student-count").textContent = students.length;
    $("#course-count").textContent = courses.length;

    const query = ($("#student-search").value || "").toLowerCase();

    const filtered = students.filter(student =>
        (student.name + " " + student.email).toLowerCase().includes(query)
    );

    const table = list => {
        if (!list.length) return "<p>Nenhum aluno cadastrado.</p>";

        return `
            <table>
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>E-mail</th>
                        <th>Curso</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${list.map(student => `
                        <tr>
                            <td>${escapeHTML(student.name)}</td>
                            <td>${escapeHTML(student.email)}</td>
                            <td>${escapeHTML(student.course?.name || "")}</td>
                            <td>
                                <button class="small"
                                    data-action="edit-student"
                                    data-id="${student.id}">Editar</button>
                                <button class="small danger"
                                    data-action="delete-student"
                                    data-id="${student.id}">Excluir</button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
    };

    $("#students-list").innerHTML = table(filtered);
    $("#recent").innerHTML = table(students.slice(0, 5));

    const courseQuery = ($("#course-search").value || "").toLowerCase();

    $("#courses-list").innerHTML = courses
        .filter(course => course.name.toLowerCase().includes(courseQuery))
        .map(course => `
            <div class="course">
                <h3>${escapeHTML(course.name)}</h3>
                <p>${escapeHTML(course.description || "")}</p>
                <button class="small"
                    data-action="edit-course"
                    data-id="${course.id}">Editar</button>
                <button class="small danger"
                    data-action="delete-course"
                    data-id="${course.id}">Excluir</button>
            </div>
        `).join("") || "<p>Nenhum curso cadastrado.</p>";

    $("#student-course").innerHTML =
        '<option value="">Selecione um curso</option>' +
        courses.map(course => `
            <option value="${course.id}">${escapeHTML(course.name)}</option>
        `).join("");
}

async function loadData() {
    try {
        const [studentData, courseData] = await Promise.all([
            api("/students"),
            api("/courses")
        ]);

        students = studentData;
        courses = courseData;

        render();
        $("#status").textContent = "● Conectado";
    } catch (error) {
        $("#status").textContent = "● Sem conexão";
        notify(error.message);
    }
}

function openStudent(student = null) {
    $("#student-form").reset();

    $("#student-id").value = student?.id || "";
    $("#student-name").value = student?.name || "";
    $("#student-email").value = student?.email || "";

    render();

    $("#student-course").value = student?.course_id || "";

    $("#student-modal-title").textContent =
        student ? "Editar aluno" : "Novo aluno";

    $("#student-modal").showModal();
}

function openCourse(course = null) {
    $("#course-form").reset();

    $("#course-id").value = course?.id || "";
    $("#course-name").value = course?.name || "";
    $("#course-description").value = course?.description || "";

    $("#course-modal-title").textContent =
        course ? "Editar curso" : "Novo curso";

    $("#course-modal").showModal();
}

document.addEventListener("click", async event => {
    const viewButton = event.target.closest("[data-view]");

    if (viewButton) {
        showView(viewButton.dataset.view);
        return;
    }

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "new-student") openStudent();
    if (action === "new-course") openCourse();

    if (action === "close") {
        button.closest("dialog").close();
    }

    if (action === "edit-student") {
        openStudent(students.find(item => item.id === id));
    }

    if (action === "edit-course") {
        openCourse(courses.find(item => item.id === id));
    }

    if (action === "delete-student" &&
        confirm("Deseja excluir este aluno?")) {
        try {
            await api("/students/" + id, { method: "DELETE" });
            notify("Aluno excluído!");
            await loadData();
        } catch (error) {
            notify(error.message);
        }
    }

    if (action === "delete-course" &&
        confirm("Deseja excluir este curso?")) {
        try {
            await api("/courses/" + id, { method: "DELETE" });
            notify("Curso excluído!");
            await loadData();
        } catch (error) {
            notify(error.message);
        }
    }
});

$("#student-form").addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("#student-id").value;

    const payload = {
        name: $("#student-name").value.trim(),
        email: $("#student-email").value.trim(),
        course_id: $("#student-course").value
    };

    try {
        await api(id ? "/students/" + id : "/students", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        $("#student-modal").close();
        notify("Aluno salvo com sucesso!");
        await loadData();

    } catch (error) {
        notify(error.message);
    }
});

$("#course-form").addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("#course-id").value;

    const payload = {
        name: $("#course-name").value.trim(),
        description: $("#course-description").value.trim()
    };

    try {
        await api(id ? "/courses/" + id : "/courses", {
            method: id ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        $("#course-modal").close();
        notify("Curso salvo com sucesso!");
        await loadData();

    } catch (error) {
        notify(error.message);
    }
});

$("#student-search").addEventListener("input", render);
$("#course-search").addEventListener("input", render);

loadData();
