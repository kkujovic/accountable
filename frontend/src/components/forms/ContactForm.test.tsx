import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { CONTACTS, GETS } from "../../test/fixtures";
import { fakeApi, renderWithApp, type Call } from "../../test/render";
import { ContactForm } from "./ContactForm";

// Toasts outlive the render that showed them.
afterEach(() => void toast.dismiss());

function setup({
  contact,
  handle,
}: {
  contact?: (typeof CONTACTS)[number];
  handle?: (call: Call) => { status: number; body?: unknown } | undefined;
} = {}) {
  const api = fakeApi(GETS, handle);
  const onOpenChange = vi.fn();
  const onSaved = vi.fn();
  renderWithApp(
    <ContactForm open onOpenChange={onOpenChange} contact={contact} onSaved={onSaved} />,
  );
  return { user: userEvent.setup(), api, onOpenChange, onSaved };
}

const field = (name: string) => screen.getByRole("textbox", { name });
const organization = () => screen.getByRole("combobox", { name: "Organization" });
const status = () => screen.getByRole("combobox", { name: "Status" });
const save = () => screen.getByRole("button", { name: "Save" });

test("opens with the first name focused", async () => {
  setup();
  await waitFor(() => expect(field("First name")).toHaveFocus());
});

test("a new contact starts as a lead with no organization (C1)", async () => {
  setup();
  expect(screen.getByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  expect(status()).toHaveValue("lead");
  expect(organization()).toHaveTextContent("No organization");
});

test("adding sends what was typed, with blanks left empty", async () => {
  const { user, api, onOpenChange, onSaved } = setup();
  await user.type(field("First name"), "  Gil ");
  await user.type(field("Last name"), "Hart");
  await user.type(field("Email"), "gil@example.com");
  await user.type(field("Job title"), "   ");
  await user.click(organization());
  await user.click(await screen.findByRole("option", { name: /Zenith Bank/ }));
  await user.selectOptions(status(), "qualified");
  await user.click(save());

  expect(await screen.findByText("Contact added")).toBeInTheDocument();
  expect(api.writes()).toEqual([
    {
      method: "POST",
      path: "/contacts",
      body: {
        first_name: "Gil",
        last_name: "Hart",
        email: "gil@example.com",
        phone: null,
        job_title: null,
        organization_id: 2,
        status: "qualified",
      },
    },
  ]);
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 999 }));
});

test("editing starts from the contact and changes that one", async () => {
  const { user, api } = setup({ contact: { ...CONTACTS[0], phone: "555-0101" } });
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  await waitFor(() => expect(field("First name")).toHaveFocus());
  expect(field("Last name")).toHaveValue("Berg");
  expect(field("Email")).toHaveValue("anna@example.com");
  expect(field("Phone")).toHaveValue("555-0101");
  expect(status()).toHaveValue("customer");
  await waitFor(() => expect(organization()).toHaveTextContent("Zenith Bank"));

  await user.click(organization());
  await user.click(await screen.findByRole("option", { name: "No organization" }));
  await user.clear(field("Phone"));
  await user.click(save());

  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
  expect(api.writes()[0]).toMatchObject({
    method: "PATCH",
    path: "/contacts/1",
    body: { first_name: "Anna", organization_id: null, phone: null, status: "customer" },
  });
});

test("first and last names are required and the email must look like one (C1, G5)", async () => {
  const { user, api } = setup();
  await user.type(field("Email"), "gil@");
  await user.click(save());
  expect(await screen.findByText("Enter a first name")).toBeInTheDocument();
  expect(screen.getByText("Enter a last name")).toBeInTheDocument();
  expect(screen.getByText("Enter an email address like name@example.com")).toBeInTheDocument();
  expect(field("Email")).toHaveAttribute("aria-invalid", "true");
  expect(api.writes()).toHaveLength(0);
});

test("an error from the server shows beside its field and keeps what was typed (G5)", async () => {
  const { user, onOpenChange } = setup({
    handle: () => ({
      status: 422,
      body: { detail: [{ loc: ["body", "email"], msg: "That address is taken" }] },
    }),
  });
  await user.type(field("First name"), "Gil");
  await user.type(field("Last name"), "Hart");
  await user.type(field("Email"), "gil@example.com");
  await user.click(save());

  expect(await screen.findByText("That address is taken")).toBeInTheDocument();
  expect(screen.getByText("Not saved. Check the fields marked below.")).toBeInTheDocument();
  expect(field("Email")).toHaveValue("gil@example.com");
  expect(onOpenChange).not.toHaveBeenCalled();
});

test("Cancel closes without saving", async () => {
  const { user, api, onOpenChange } = setup();
  await user.type(field("First name"), "Gil");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(api.writes()).toHaveLength(0);
});

test("Save can't be pressed twice while saving", async () => {
  const { user } = setup({ contact: CONTACTS[0], handle: () => new Promise(() => {}) as never });
  await user.click(save());
  expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
});
