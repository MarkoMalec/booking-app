"use client";

import React, { useState } from "react";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import { useEdgeStore } from "~/lib/edgestore";
import { SingleImageDropzone } from "~/components/ui/SingleImageDropzone";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { ImagePlus } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "~/components/ui/avatar";
import { toast } from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Progress } from "~/components/ui/progress";

type ProfilePhotoProps = {
  userId: string;
  photo: string | null;
};

const ProfilePhoto = ({ userId, photo }: ProfilePhotoProps) => {
  const [file, setFile] = useState<File>();
  const [fileUrl, setFileUrl] = useState("");
  const [progress, setProgress] = useState(0);
  const { edgestore } = useEdgeStore();
  const { doFetch } = useMutatingFetch();

  return (
    <Dialog>
      <DialogTrigger>
        <Avatar
          className={`${
            !photo ? "" : "avatar-edit-hover"
          } relative h-[90px] w-[90px]`}
        >
          <AvatarImage src={photo ? photo : ""} />
          <AvatarFallback>
            <ImagePlus />
          </AvatarFallback>
        </Avatar>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Uredi profilnu fotografiju</DialogTitle>
          <DialogDescription>Kliknite na sliku ili povucite novu.</DialogDescription>
        </DialogHeader>
        <SingleImageDropzone
          height={360}
          value={file ? file : photo ? photo : ""}
          onChange={(file) => {
            setFile(file);
          }}
        />
        <Button
          onClick={async () => {
            try {
              let uploadedImageUrl = fileUrl;
              if (file) {
                const replaceTargetUrl = photo ? photo : null;
                const res = await edgestore.publicFiles.upload({
                  file,
                  options: replaceTargetUrl ? { replaceTargetUrl } : {},
                  onProgressChange: (progress) => {
                    setProgress(progress);
                  },
                });
                uploadedImageUrl = res.url;
              }

              if (uploadedImageUrl) {
                await doFetch(
                  "/api/user/edit",
                  {
                    method: "PATCH",
                    body: JSON.stringify({
                      id: userId,
                      fileUrl: uploadedImageUrl,
                    }),
                    headers: {
                      "Content-Type": "application/json",
                    },
                  },
                  {
                    onSuccessCallback: () => {
                      toast.success("Fotografija uspješno promijenjena");
                      setFileUrl(uploadedImageUrl);
                      setProgress(0);
                    },
                    onErrorCallback: (err) => {
                      toast.error(err as string);
                      setProgress(0);
                    },
                    refresh: true,
                  }
                );
              }
            } catch (error) {
              console.error("Error updating profile photo:", error);
              toast.error("Failed to update profile photo");
            }
          }}
        >
          Spremi
        </Button>
        {progress > 0 && progress < 100 ? <Progress value={progress} /> : null}
      </DialogContent>
    </Dialog>
  );
};

export default ProfilePhoto;
