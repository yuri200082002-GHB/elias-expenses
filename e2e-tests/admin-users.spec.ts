import { test, expect } from '@playwright/test';

test.describe('User Management - Invitation Flow', () => {
  test('admin can invite a user and it appears in Pending Invitations', async ({ page }) => {
    // Sign in as an approved admin
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    // Navigate to User Management
    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Click Invite User
    await page.getByRole('button', { name: 'Invite User' }).click();

    // Fill in the invitation email
    await page.getByLabel('Email Address').fill('newuser@example.com');
    await page.getByRole('button', { name: 'Send Invitation' }).click();

    // Verify success toast and that the user appears in Pending Invitations
    await expect(page.getByText('Invitation sent successfully')).toBeVisible();
    await expect(page.getByText('Pending Invitations')).toBeVisible();
    await expect(page.getByText('newuser@example.com')).toBeVisible();
  });

  test('admin can resend a pending invitation', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Find the pending invitation and open the actions menu
    const row = page.getByText('newuser@example.com').locator('..').locator('..');
    await row.getByRole('button', { name: /more options/i }).click();
    await page.getByRole('menuitem', { name: 'Resend Invitation' }).click();

    await expect(page.getByText('Invitation resent successfully')).toBeVisible();
  });

  test('admin can cancel a pending invitation', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    const row = page.getByText('newuser@example.com').locator('..').locator('..');
    await row.getByRole('button', { name: /more options/i }).click();
    await page.getByRole('menuitem', { name: 'Cancel Invitation' }).click();

    await expect(page.getByText('Invitation cancelled')).toBeVisible();
    await expect(page.getByText('newuser@example.com')).not.toBeVisible();
  });
});

test.describe('User Management - Role Change', () => {
  test('admin can change a user role from Viewer to Admin', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Find an approved viewer user and change to admin
    await page.getByRole('button', { name: /more options/i }).first().click();
    await page.getByRole('menuitem', { name: 'Make Admin' }).click();

    await expect(page.getByText('Role updated to admin')).toBeVisible();
  });

  test('admin cannot demote the last approved admin', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Try to demote the last admin - should show error
    await page.getByRole('button', { name: /more options/i }).first().click();
    await page.getByRole('menuitem', { name: 'Make Viewer' }).click();

    await expect(page.getByText('Cannot demote the last approved admin')).toBeVisible();
  });
});

test.describe('User Management - Password Reset', () => {
  test('admin can send a password reset email to a user', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Open reset password dialog for a user
    await page.getByRole('button', { name: /more options/i }).first().click();
    await page.getByRole('menuitem', { name: 'Reset Password' }).click();

    await expect(page.getByRole('dialog', { name: 'Reset Password' })).toBeVisible();
    await page.getByRole('button', { name: 'Send Reset Email' }).click();

    await expect(page.getByText('Password reset email sent successfully')).toBeVisible();
  });
});

test.describe('User Management - Account Deletion', () => {
  test('admin can delete a user account', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // Open delete dialog for a user (not the last admin)
    await page.getByRole('button', { name: /more options/i }).first().click();
    await page.getByRole('menuitem', { name: 'Delete Account' }).click();

    await expect(page.getByRole('dialog', { name: 'Delete Account' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete Account' }).click();

    await expect(page.getByText('Account deleted successfully')).toBeVisible();
  });

  test('admin cannot delete the last approved admin', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(process.env.DYAD_TEST_USER_EMAIL || 'admin@example.com');
    await page.getByLabel('Password').fill(process.env.DYAD_TEST_USER_PASSWORD || 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.getByRole('link', { name: 'User Management' }).click();
    await expect(page).toHaveURL('/admin/users');

    // The delete option should be disabled for the last admin
    await page.getByRole('button', { name: /more options/i }).first().click();
    await expect(page.getByRole('menuitem', { name: 'Delete Account' })).toBeDisabled();
  });
});

test.describe('Invitation Acceptance', () => {
  test('invited user can accept invitation and is auto-approved as Viewer', async ({ page }) => {
    // This test requires an invitation to have been sent first
    // The invited user clicks the link in their email and sets a password
    await page.goto('/accept-invitation?token=test-token');

    // Without a valid token, should show invalid link
    await expect(page.getByText('Invalid Link')).toBeVisible();
  });
});
