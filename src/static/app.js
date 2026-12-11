document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const searchInput = document.getElementById("activity-search");
  const categoryFilter = document.getElementById("category-filter");
  const sortSelect = document.getElementById("activity-sort");
  const resultsMessage = document.getElementById("activity-results");
  const signupModal = document.getElementById("signup-modal");
  const signupActivityName = document.getElementById("signup-activity-name");
  const closeSignupModalButton = document.getElementById("close-signup-modal");
  const userMenuButton = document.getElementById("user-menu-button");
  const userMenuPopover = document.getElementById("user-menu-popover");
  const teacherStatus = document.getElementById("teacher-status");
  const loginButton = document.getElementById("login-button");
  const logoutButton = document.getElementById("logout-button");
  const loginModal = document.getElementById("login-modal");
  const closeLoginModalButton = document.getElementById("close-login-modal");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");

  let activities = {};
  let isTeacher = false;
  let selectedActivity = "";

  function setUserMenuOpen(isOpen) {
    userMenuPopover.classList.toggle("hidden", !isOpen);
    userMenuButton.setAttribute("aria-expanded", String(isOpen));
  }

  function openLoginModal() {
    setUserMenuOpen(false);
    loginError.classList.add("hidden");
    loginModal.classList.remove("hidden");
    document.getElementById("username").focus();
  }

  function closeLoginModal() {
    loginModal.classList.add("hidden");
    loginForm.reset();
  }

  function openSignupModal(activity) {
    selectedActivity = activity;
    signupActivityName.textContent = activity;
    messageDiv.classList.add("hidden");
    signupModal.classList.remove("hidden");
    document.getElementById("email").focus();
  }

  function closeSignupModal() {
    signupModal.classList.add("hidden");
    signupForm.reset();
    selectedActivity = "";
  }

  function updateTeacherControls() {
    loginButton.classList.toggle("hidden", isTeacher);
    logoutButton.classList.toggle("hidden", !isTeacher);
    teacherStatus.textContent = isTeacher
      ? "Signed in as a teacher"
      : "Not signed in";
    userMenuButton.setAttribute(
      "aria-label",
      isTeacher ? "Teacher account" : "Teacher login"
    );
    renderActivities();
  }

  async function fetchAuthStatus() {
    try {
      const response = await fetch("/auth/status");
      const result = await response.json();
      isTeacher = response.ok && result.authenticated;
    } catch (error) {
      isTeacher = false;
      console.error("Error checking login status:", error);
    }

    updateTeacherControls();
  }

  function getVisibleActivities() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const category = categoryFilter.value;

    return Object.entries(activities)
      .filter(([name, details]) => {
        const matchesCategory =
          !category || details.category === category;
        const searchableText =
          `${name} ${details.description} ${details.schedule} ${details.category}`
            .toLowerCase();

        return matchesCategory && searchableText.includes(searchTerm);
      })
      .sort(([nameA, detailsA], [nameB, detailsB]) => {
        switch (sortSelect.value) {
          case "name-desc":
            return nameB.localeCompare(nameA);
          case "time-asc":
            return (
              new Date(detailsA.next_session) -
              new Date(detailsB.next_session)
            );
          case "time-desc":
            return (
              new Date(detailsB.next_session) -
              new Date(detailsA.next_session)
            );
          default:
            return nameA.localeCompare(nameB);
        }
      });
  }

  function renderActivities() {
    const visibleActivities = getVisibleActivities();
    activitiesList.innerHTML = "";

    if (visibleActivities.length === 0) {
      activitiesList.innerHTML =
        '<p class="empty-state">No activities match your filters.</p>';
    } else {
      visibleActivities.forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;

        const deleteButton = (email) =>
          isTeacher
            ? `<button class="delete-btn" data-activity="${name}" data-email="${email}" aria-label="Unregister ${email} from ${name}">❌</button>`
            : "";

        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span>${deleteButton(email)}</li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        const registerButton = isTeacher
          ? `<button class="register-student-btn" type="button" data-activity="${name}">
              Register student
            </button>`
          : "";

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p class="activity-category">${details.category}</p>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
          <div class="activity-card-footer">
            ${registerButton}
          </div>
        `;

        activitiesList.appendChild(activityCard);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });

      document.querySelectorAll(".register-student-btn").forEach((button) => {
        button.addEventListener("click", () =>
          openSignupModal(button.dataset.activity)
        );
      });
    }

    const count = visibleActivities.length;
    resultsMessage.textContent = `${count} ${
      count === 1 ? "activity" : "activities"
    } shown`;
  }

  function populateFilters() {
    const selectedCategory = categoryFilter.value;
    const categories = [
      ...new Set(Object.values(activities).map(({ category }) => category)),
    ].sort((a, b) => a.localeCompare(b));

    categoryFilter.innerHTML =
      '<option value="">All categories</option>' +
      categories
        .map(
          (category) =>
            `<option value="${category}">${category}</option>`
        )
        .join("");

    if (categories.includes(selectedCategory)) {
      categoryFilter.value = selectedCategory;
    }
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activityData = await response.json();
      activities = Object.fromEntries(
        Object.entries(activityData).map(([name, details]) => [
          name,
          {
            ...details,
            category: details.category || "Uncategorized",
          },
        ])
      );

      populateFilters();
      renderActivities();
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle unregister functionality
  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";

        if (response.status === 401) {
          isTeacher = false;
          updateTeacherControls();
          openLoginModal();
        }
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to unregister. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error unregistering:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = selectedActivity;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        signupForm.reset();

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  searchInput.addEventListener("input", renderActivities);
  categoryFilter.addEventListener("change", renderActivities);
  sortSelect.addEventListener("change", renderActivities);

  userMenuButton.addEventListener("click", () => {
    setUserMenuOpen(userMenuPopover.classList.contains("hidden"));
  });

  loginButton.addEventListener("click", openLoginModal);
  closeLoginModalButton.addEventListener("click", closeLoginModal);
  closeSignupModalButton.addEventListener("click", closeSignupModal);

  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      closeLoginModal();
    }
  });

  signupModal.addEventListener("click", (event) => {
    if (event.target === signupModal) {
      closeSignupModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLoginModal();
      closeSignupModal();
      setUserMenuOpen(false);
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    loginError.classList.add("hidden");

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: document.getElementById("username").value,
          password: document.getElementById("password").value,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Login failed");
      }

      isTeacher = true;
      closeLoginModal();
      updateTeacherControls();
    } catch (error) {
      loginError.textContent = error.message;
      loginError.classList.remove("hidden");
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      const response = await fetch("/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("Logout failed");
      }

      isTeacher = false;
      setUserMenuOpen(false);
      updateTeacherControls();
    } catch (error) {
      console.error(error);
    }
  });

  // Initialize app
  fetchActivities();
  fetchAuthStatus();
});
