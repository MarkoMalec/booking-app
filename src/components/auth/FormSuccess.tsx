import { CircleCheck } from "lucide-react";

import { FormNotice } from "./FormNotice";

interface FormSuccessProps {
  message?: string;
  className?: string;
}

export const FormSuccess = ({ message, className }: FormSuccessProps) => (
  <FormNotice
    tone="success"
    icon={CircleCheck}
    message={message}
    className={className}
  />
);
