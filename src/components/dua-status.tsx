import { CheckIcon, PencilSimpleLineIcon, SealQuestionIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { Dua } from "@/db/schema";

const Row = ({
  action,
  children,
  icon,
}: {
  action?: ReactNode;
  children: ReactNode;
  icon: ReactNode;
}) => (
  <div className="flex h-10 items-center gap-2 border-b bg-popover pl-2.5 text-foreground [&>svg]:size-4 [&>svg]:shrink-0">
    {icon}
    <p className="min-w-0 flex-1 truncate type-label">{children}</p>
    {action}
  </div>
);

const ACTION = "border-l bg-primary px-3 text-primary-foreground hover:bg-[#ff8ba6]";

/** What still waits for the owner. The owner gets a button for each; visitors see only the first. */
export const DuaStatus = ({
  className,
  dua,
  onCheck,
  onReview,
}: {
  className?: string;
  dua: Dua;
  onCheck?: () => void;
  onReview?: () => void;
}) =>
  dua.needsCheck || onReview ? (
    <div className={cn("relative z-10", className)}>
      {dua.needsCheck ? (
        <Row
          action={
            onCheck ? (
              <Button
                aria-label={`Mark ${dua.title} as checked`}
                className={ACTION}
                onClick={onCheck}
                variant="segment"
              >
                <CheckIcon data-icon="inline-start" />
                Mark checked
              </Button>
            ) : null
          }
          icon={<SealQuestionIcon />}
        >
          Not checked yet
        </Row>
      ) : null}
      {onReview ? (
        <Row
          action={
            <Button
              aria-label={`Review the edit to ${dua.title}`}
              className={ACTION}
              onClick={onReview}
              variant="segment"
            >
              Review
            </Button>
          }
          icon={<PencilSimpleLineIcon />}
        >
          Edit suggested
        </Row>
      ) : null}
    </div>
  ) : null;
