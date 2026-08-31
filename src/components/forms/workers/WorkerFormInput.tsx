import React from "react";
import { Control } from "react-hook-form";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { ChevronsUpDown, Check, KeyRound, Eye, EyeClosed } from "lucide-react";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import { cn } from "~/lib/utils";
import { Skeleton } from "~/components/ui/skeleton";
import toast from "react-hot-toast";
import { AutosizeTextarea } from "~/components/ui/auto-size-textarea";

type UserFormInputProps = {
  control: Control<any>;
  name: string;
  type:
    | "text"
    | "email"
    | "password"
    | "switch"
    | "datetime-local"
    | "textarea"
    | "combobox";
  label: string;
  placeholder: string;
};

const WorkerFormInput: React.FC<UserFormInputProps> = ({
  control,
  name,
  type,
  label,
  placeholder,
}) => {
  const [isPasswordVisible, setIsPasswordVisible] = React.useState(false);

  const handleShowPassword = () => {
    setIsPasswordVisible((prev) => !prev);
  };

  const createRandomPassword = () => {
    const charCount = 20;

    const chars =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$";

    let password = "";

    for (let i = 0; i < charCount; i++) {
      const randomIndex = Math.floor(Math.random() * chars.length);
      password += chars[randomIndex];
    }

    if (password !== "") {
      toast.success("Nasumična lozinka je generirana!");
    }

    return password;
  };

  if (type === "password") {
    return (
      <FormField
        control={control}
        name={name}
        render={({ field }) => (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <FormControl>
              <div className="flex gap-2">
                <div className="relative">
                  <Input
                    className="pr-10"
                    type={`${isPasswordVisible ? "text" : "password"}`}
                    placeholder={placeholder}
                    {...field}
                  />
                  <div
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={handleShowPassword}
                  >
                    {isPasswordVisible ? (
                      <EyeClosed size="20" />
                    ) : (
                      <Eye size="20" />
                    )}
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    field.onChange(createRandomPassword());
                  }}
                >
                  <KeyRound />
                </Button>
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    );
  }

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem
          className={type === "switch" ? "flex items-center gap-5" : ""}
        >
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {type === "switch" ? (
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            ) : type === "textarea" ? (
              <AutosizeTextarea {...field} />
            ) : (
              <Input type={type} placeholder={placeholder} {...field} />
            )}
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export default WorkerFormInput;
