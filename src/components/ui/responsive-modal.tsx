'use client';

import * as React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';

import { cn } from '~/lib/utils';
import { Button } from '~/components/ui/button';
import { ClosingSnapshot, ControlledOpen } from '~/components/ui/closing-snapshot';

const ResponsiveModal = (props: DialogPrimitive.Root.Props) => (
  <ControlledOpen open={props.open}>
    <DialogPrimitive.Root {...props} />
  </ControlledOpen>
);

const ResponsiveModalTrigger = DialogPrimitive.Trigger;

const ResponsiveModalClose = DialogPrimitive.Close;

const ResponsiveModalPortal = DialogPrimitive.Portal;

const ResponsiveModalOverlay = React.forwardRef<
  HTMLDivElement,
  DialogPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Backdrop
    className={cn(
      'fixed inset-0 z-50 bg-black/10 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
      className,
    )}
    {...props}
    ref={ref}
  />
));
ResponsiveModalOverlay.displayName = 'ResponsiveModalOverlay';

// Phones: a sheet that slides in from its side. lg and up: a centred dialog
// that fades and zooms like ui/dialog. Slide classes are max-lg only, and
// centring uses translate while the animation uses transform, so the two
// never add up (the old slide-from-left-1/2 trick made it fly in from the
// top-left under Tailwind 4).
const ResponsiveModalVariants = cva(
  cn(
    'fixed z-50 overflow-y-auto bg-popover p-6 text-popover-foreground shadow-lg outline-none data-open:animate-in data-closed:animate-out data-open:fade-in-0 data-closed:fade-out-0 max-lg:duration-300',
    'lg:inset-auto lg:top-1/2 lg:left-1/2 lg:h-fit lg:w-full lg:max-w-lg lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-xl lg:border-0 lg:ring-1 lg:ring-foreground/10 lg:duration-150 lg:data-open:zoom-in-95 lg:data-closed:zoom-out-95',
  ),
  {
    variants: {
      side: {
        top: 'inset-x-0 top-0 max-h-[80dvh] rounded-b-xl border-b max-lg:data-open:slide-in-from-top max-lg:data-closed:slide-out-to-top',
        bottom:
          'inset-x-0 bottom-0 max-h-[80dvh] rounded-t-xl border-t max-lg:data-open:slide-in-from-bottom max-lg:data-closed:slide-out-to-bottom',
        left: 'inset-y-0 left-0 h-full w-3/4 rounded-r-xl border-r sm:max-w-sm max-lg:data-open:slide-in-from-left max-lg:data-closed:slide-out-to-left',
        right:
          'inset-y-0 right-0 h-full w-3/4 rounded-l-xl border-l sm:max-w-sm max-lg:data-open:slide-in-from-right max-lg:data-closed:slide-out-to-right',
      },
    },
    defaultVariants: {
      side: 'bottom',
    },
  },
);

interface ResponsiveModalContentProps
  extends DialogPrimitive.Popup.Props,
    VariantProps<typeof ResponsiveModalVariants> {}

const ResponsiveModalContent = React.forwardRef<
  HTMLDivElement,
  ResponsiveModalContentProps
>(({ side = 'bottom', className, children, ...props }, ref) => (
  <ResponsiveModalPortal>
    <ResponsiveModalOverlay />
    <DialogPrimitive.Popup
      ref={ref}
      className={cn(ResponsiveModalVariants({ side }), className)}
      {...props}
      render={(popupProps, state) => (
        <div {...popupProps}>
          <ClosingSnapshot open={state.open}>{children}</ClosingSnapshot>
          <ResponsiveModalClose
            render={<Button variant="ghost" size="icon-sm" className="absolute right-4 top-4" />}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </ResponsiveModalClose>
        </div>
      )}
    />
  </ResponsiveModalPortal>
));
ResponsiveModalContent.displayName = 'ResponsiveModalContent';

const ResponsiveModalHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col space-y-2 text-center sm:text-left', className)} {...props} />
);
ResponsiveModalHeader.displayName = 'ResponsiveModalHeader';

const ResponsiveModalFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2', className)}
    {...props}
  />
);
ResponsiveModalFooter.displayName = 'ResponsiveModalFooter';

const ResponsiveModalTitle = React.forwardRef<
  HTMLHeadingElement,
  DialogPrimitive.Title.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold text-foreground', className)}
    {...props}
  />
));
ResponsiveModalTitle.displayName = 'ResponsiveModalTitle';

const ResponsiveModalDescription = React.forwardRef<
  HTMLParagraphElement,
  DialogPrimitive.Description.Props
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
ResponsiveModalDescription.displayName = 'ResponsiveModalDescription';

export {
  ResponsiveModal,
  ResponsiveModalPortal,
  ResponsiveModalOverlay,
  ResponsiveModalTrigger,
  ResponsiveModalClose,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalFooter,
  ResponsiveModalTitle,
  ResponsiveModalDescription,
};
