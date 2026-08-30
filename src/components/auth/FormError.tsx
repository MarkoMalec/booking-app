import { CircleAlert } from "lucide-react";

import { FormNotice } from "./FormNotice";

interface FormErrorProps {
  message?: string;
  className?: string;
}

export const FormError = ({ message, className }: FormErrorProps) => (
  <FormNotice
    tone="error"
    icon={CircleAlert}
    message={message}
    className={className}
  />
);
