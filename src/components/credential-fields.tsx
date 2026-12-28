import { EnvelopeSimpleIcon, EyeIcon, EyeSlashIcon, LockKeyIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

export const EmailField = () => (
  <Field>
    <FieldLabel htmlFor="email">Email</FieldLabel>
    <InputGroup>
      <InputGroupInput autoComplete="username" id="email" name="email" required type="email" />
      <InputGroupAddon>
        <EnvelopeSimpleIcon />
      </InputGroupAddon>
    </InputGroup>
  </Field>
);

export const PasswordField = ({
  busy,
  isNew,
}: {
  /** Hides the password again while the form is being sent. */
  busy: boolean;
  /** Choosing a password, rather than entering one. */
  isNew?: boolean;
}) => {
  const [show, setShow] = useState(false);
  const visible = show && !busy;

  return (
    <Field>
      <FieldLabel htmlFor="password">Password</FieldLabel>
      <InputGroup>
        <InputGroupInput
          aria-describedby={isNew ? "password-hint" : undefined}
          autoCapitalize="none"
          autoComplete={isNew ? "new-password" : "current-password"}
          id="password"
          maxLength={isNew ? 128 : undefined}
          minLength={isNew ? 10 : undefined}
          name="password"
          required
          spellCheck={false}
          type={visible ? "text" : "password"}
        />
        <InputGroupAddon>
          <LockKeyIcon />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end" className="py-0">
          <InputGroupButton
            aria-label={visible ? "Hide password" : "Show password"}
            className="size-9"
            onClick={() => setShow(!show)}
            size="icon-sm"
          >
            {visible ? <EyeSlashIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {isNew ? (
        <FieldDescription id="password-hint">At least 10 characters.</FieldDescription>
      ) : null}
    </Field>
  );
};
