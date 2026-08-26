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

const UserFormInput: React.FC<UserFormInputProps> = ({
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
        </FormItem>
      )}
    />
  );
};

export default UserFormInput;

type RoleFormInputProps = {
  form: any;
  name: string;
  label: string;
  placeholder: string;
};

interface Role {
  id: string;
  name: string;
}

export const SelectRoleInput = ({
  form,
  name,
  label,
  placeholder,
}: RoleFormInputProps) => {
  const [roles, setRoles] = React.useState<Role[] | null>(null);
  const { doFetch } = useMutatingFetch();

  const fetchUserRoles = async () => {
    await doFetch(
      "/api/users/roles",
      {
        method: "GET",
      },
      {
        onSuccessCallback: (data) => {
          setRoles(data);
        },
        onErrorCallback: (err) => {
          console.error(err);
        },
      },
    );
  };

  React.useEffect(() => {
    fetchUserRoles();
  }, []);

  if (!roles) {
    return (
      <>
        <Skeleton className="h-3 w-full max-w-[100px]" />
        <Skeleton className="h-8 w-full max-w-[200px]" />
      </>
    );
  }

  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-col">
          <FormLabel>{label}</FormLabel>
          <Popover>
            <PopoverTrigger asChild>
              <FormControl>
                <Button
                  variant="outline"
                  role="combobox"
                  className={cn(
                    "w-[200px] justify-between",
                    !field.value && "text-muted-foreground",
                  )}
                >
                  {field.value
                    ? roles.find((role) => role.id === field.value)?.name
                    : placeholder}
                  <ChevronsUpDown className="opacity-50" />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-0">
              <Command>
                <CommandInput
                  placeholder="Search framework..."
                  className="h-9"
                />
                <CommandList>
                  <CommandEmpty>No framework found.</CommandEmpty>
                  <CommandGroup>
                    {roles.map((role) => (
                      <CommandItem
                        value={role.name}
                        key={role.id}
                        onSelect={() => {
                          form.setValue(name, role.id, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }}
                      >
                        {role.name}
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            // Check mark visibility based on role ID match
                            role.id === field.value
                              ? "opacity-100"
                              : "opacity-0",
                          )}
                        />
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <FormDescription>
            Uloga određuje privilegije i pristup korisnika unutar aplikacije.
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
