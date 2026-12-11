import { expect, test } from "@playwright/test";

test("unverified signup requires a code even when Neon returns a token", async ({ page }) => {
  const email = "reader@example.test";
  const user = { id: "test-reader", name: "Reader", email, emailVerified: false };
  let deliveries = 0;
  await page.route("**/api/auth/sign-up/email", route =>
    route.fulfill({ json: { token: "test-session", user } }));
  await page.route("**/api/auth/email-otp/send-verification-otp", route => {
    expect(route.request().postDataJSON()).toEqual({ email, type: "email-verification" });
    deliveries++;
    return deliveries === 1
      ? route.fulfill({ status: 429, json: { message: "Try again shortly" } })
      : route.fulfill({ json: { success: true } });
  });
  await page.route("**/api/auth/email-otp/verify-email", route => {
    const { otp } = route.request().postDataJSON();
    return otp === "012345"
      ? route.fulfill({ json: { status: true, user: { ...user, emailVerified: true } } })
      : route.fulfill({ status: 400, json: { message: "Invalid verification code" } });
  });
  await page.route("**/api/auth/sign-in/email", route =>
    route.fulfill({ status: 401, json: { message: "Session unavailable" } }));
  await page.goto("/auth/sign-up");
  await page.getByLabel("Full name").fill("Reader");
  await page.getByLabel("Email address").fill(email);
  await page.locator("#auth-password").fill("ExamplePass123!");
  await page.getByRole("button", { name: "Create Free Account" }).click();
  await expect(page.locator("main [role=status]")).toContainText("Try again shortly");
  await page.getByRole("button", { name: "Resend verification code" }).click();
  await expect(page.locator("main [role=status]")).toContainText("Verification code sent");
  await page.getByLabel("Verification code", { exact: false }).fill("111111");
  await page.getByRole("button", { name: "Verify & Continue" }).click();
  await expect(page.locator("main [role=status]")).toContainText("Invalid verification code");
  await page.locator("#auth-otp").fill("012345");
  await page.getByRole("button", { name: "Verify & Continue" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.locator("main [role=status]")).toContainText("Email verified");
});

test("signed-out visitors see the login page and cannot load workspace data", async ({ page, request }) => {
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  for (const path of ["/api/tasks", "/api/lists"]) {
    expect((await request.get(path)).status()).toBe(401);
  }
});

test("a demo member can create a collection and edit, complete, reopen and delete a task", async ({ request }) => {
  expect((await request.post("/api/demo-auth")).ok()).toBeTruthy();
  const created = await request.post("/api/lists", { data: { name: "Errands" } });
  expect(created.status()).toBe(201);
  const { list } = await created.json();
  const added = await request.post("/api/tasks", { data: { listId: list.id, title: "Buy milk" } });
  expect(added.status()).toBe(201);
  const { task } = await added.json();
  const path = `/api/tasks/${task.id}`;
  for (const completed of [true, false]) {
    expect((await request.patch(path, { data: { title: "Buy oats", completed } })).ok()).toBeTruthy();
    const workspace = await (await request.get("/api/tasks")).json();
    expect(workspace.tasks).toContainEqual(expect.objectContaining({ id: task.id, title: "Buy oats", completed }));
  }
  expect((await request.delete(path)).ok()).toBeTruthy();
  expect((await request.delete(`/api/lists/${list.id}`)).ok()).toBeTruthy();
  expect((await request.delete("/api/demo-auth")).ok()).toBeTruthy();
  expect((await request.get("/api/tasks")).status()).toBe(401);
});

test("verified accounts can share a collection for reading across browsers", async ({ playwright, browser, baseURL }) => {
  const member = async (id: string) => playwright.request.newContext({
    baseURL, extraHTTPHeaders: { cookie: `__Secure-neon-auth.session_token=${id}` },
  });
  const pending = await member("pending");
  expect((await pending.get("/api/tasks")).status()).toBe(401);
  await pending.dispose();
  const owner = await member("owner");
  const created = await owner.post("/api/lists", { data: { name: "Weekend" } });
  expect(created.status()).toBe(201);
  const { list } = await created.json();
  const listPath = `/api/lists/${list.id}`;
  const change = (data: object) => owner.patch(listPath, { data });
  const added = await owner.post("/api/tasks", { data: { title: "Visit library", listId: list.id, dueDate: "2020-01-01" } });
  expect(added.status()).toBe(201);
  const { task } = await added.json();
  expect((await change({ action: "rename", name: "Saturday" })).ok()).toBeTruthy();
  expect((await change({ action: "order", taskOrder: [task.id] })).ok()).toBeTruthy();
  const secondBrowser = await member("owner");
  expect((await (await secondBrowser.get("/api/lists")).json()).lists).toContainEqual(
    expect.objectContaining({ id: list.id, name: "Saturday", taskOrder: [task.id] }));
  await secondBrowser.dispose();

  const reader = await browser.newContext({ baseURL, extraHTTPHeaders: { cookie: "__Secure-neon-auth.session_token=reader" } });
  const page = await reader.newPage();
  const sharedPath = `/shared/${list.id}`;
  const before = await page.goto(sharedPath);
  expect(before?.status()).toBe(404);
  expect((await change({ action: "share", email: "Reader@example.test" })).ok()).toBeTruthy();
  await page.goto("/workspace");
  await page.getByRole("link", { name: "Saturday" }).first().click();
  await expect(page.getByText("Visit library")).toBeVisible();
  expect((await (await reader.request.get("/api/tasks")).json()).tasks).toEqual([]);
  expect((await reader.request.patch(listPath, { data: { action: "rename", name: "Changed" } })).status()).toBe(404);

  await owner.patch(`/api/tasks/${task.id}`, { data: { completed: true } });
  const cleared = await change({ action: "clear-completed" });
  expect((await cleared.json()).removed).toEqual([task.id]);
  await page.reload();
  await expect(page.getByText("Visit library")).toHaveCount(0);
  await reader.close();
  await owner.dispose();
});

test("phone user creates and reorders items, filters them and confirms deletion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.post("/api/demo-auth");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Lists", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("New collection name").fill("Errands");
  await dialog.getByRole("button", { name: "Create collection" }).click();
  await dialog.getByRole("button", { name: /Errands 0/ }).click();
  const quickTask = page.getByRole("textbox", { name: "Add a new task or brain dump" });
  for (const title of ["Buy milk", "Buy oats"]) {
    await quickTask.fill(title);
    await quickTask.press("Enter");
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }
  await page.getByRole("button", { name: "Move Buy oats up" }).press("Enter");
  await expect(page.locator("article h3").first()).toHaveText("Buy oats");
  await page.getByRole("button", { name: 'Mark "Buy oats" as complete' }).click();
  const controls = page.getByRole("region", { name: "Collection controls" });
  await controls.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.locator("article h3")).toHaveText(["Buy milk"]);
  await controls.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("article h3")).toHaveText(["Buy oats"]);
  await expect(page.locator("article h3")).toHaveCSS("text-decoration-line", "line-through");
  page.once("dialog", prompt => prompt.accept());
  await controls.getByRole("button", { name: "Clear completed" }).click();
  await expect(page.locator("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Lists", exact: true }).click();
  page.once("dialog", prompt => prompt.dismiss());
  await dialog.getByRole("button", { name: "Delete collection Errands" }).click();
  await expect(dialog.getByRole("button", { name: "Delete collection Errands" })).toBeVisible();
  page.once("dialog", prompt => prompt.accept());
  await dialog.getByRole("button", { name: "Delete collection Errands" }).click();
  await expect(dialog.getByRole("button", { name: "Delete collection Errands" })).toHaveCount(0);
});

test("login and signup explain missing fields, wrong credentials and duplicate email", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByRole("button", { name: "Sign In to Workspace" }).click();
  await expect(page.getByText("Please enter your email address.")).toBeVisible();
  await expect(page.getByText("Please enter a password.")).toBeVisible();
  await page.getByLabel("Email address").fill("member@example.test");
  await page.locator("#auth-password").fill("ExamplePass123!");
  await page.route("**/api/auth/sign-in/email", route => route.fulfill({
    status: 401, json: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
  }));
  await page.getByRole("button", { name: "Sign In to Workspace" }).click();
  await expect(page.locator("main [role=status]")).toContainText("Invalid email or password");
  await page.getByRole("tab", { name: "Create Account" }).click();
  await page.getByLabel("Full name").fill("Member");
  await page.route("**/api/auth/sign-up/email", route => route.fulfill({
    status: 422, json: { code: "USER_ALREADY_EXISTS", message: "Email is already registered" },
  }));
  await page.getByRole("button", { name: "Create Free Account" }).click();
  await expect(page.locator("main [role=status]")).toContainText(/already (registered|exists)/i);
});

test("password reset accepts the emailed code and new password", async ({ page }) => {
  const email = "member@example.test";
  await page.route("**/api/auth/email-otp/request-password-reset", route => {
    expect(route.request().postDataJSON()).toEqual({ email });
    return route.fulfill({ json: { status: true } });
  });
  await page.route("**/api/auth/email-otp/reset-password", route => {
    expect(route.request().postDataJSON()).toEqual({ email, password: "ChangedPassword123", otp: "098765" });
    return route.fulfill({ json: { success: true } });
  });
  await page.goto("/auth/reset-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send Reset Code" }).click();
  await page.locator("#auth-otp").fill("098765");
  await page.locator("#auth-password").fill("ChangedPassword123");
  await page.getByRole("button", { name: "Save New Password" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.locator("main [role=status]")).toContainText("Password updated");
});

test("dragging an item changes its saved position after a refresh", async ({ page }) => {
  await page.request.post("/api/demo-auth");
  const { list } = await (await page.request.post("/api/lists", { data: { name: "Packing" } })).json();
  for (const title of ["Boots", "Jacket"]) {
    await page.request.post("/api/tasks", { data: { listId: list.id, title } });
  }
  await page.goto("/workspace");
  const collection = page.getByRole("button", { name: "Packing 2" });
  await collection.click();
  const cards = page.locator("article");
  await cards.nth(1).locator("..").getByText("Drag").dragTo(cards.nth(0));
  await expect(page.locator("article h3")).toHaveText(["Jacket", "Boots"]);
  await page.reload();
  await collection.click();
  await expect(page.locator("article h3")).toHaveText(["Jacket", "Boots"]);
});

test("a new member verifies, refreshes a signed-in workspace, signs out and signs back in", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Full name").fill("New member");
  await page.getByLabel("Email address").fill("signup@example.test");
  await page.locator("#auth-password").fill("ExamplePass123!");
  await page.getByRole("button", { name: "Create Free Account" }).click();
  await page.getByRole("textbox", { name: "Verification code" }).fill("012345");
  await page.getByRole("button", { name: "Verify & Continue" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  await page.reload();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  expect((await page.request.get("/api/lists")).status()).toBe(401);
  await page.getByLabel("Email address").fill("signup@example.test");
  await page.locator("#auth-password").fill("ExamplePass123!");
  await page.getByRole("button", { name: "Sign In to Workspace" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
});
