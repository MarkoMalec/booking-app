"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

const BackButton = () => {
  const [prevPage, setPrevPage] = useState("/");

  useEffect(() => {
    setPrevPage(document.referrer || "/");
  }, []);

  return (
    <div
      data-cursor-size="60px"
      data-cursor-stick="#back-button"
      data-cursor-exclusion
      className="p-[35px] absolute left-4 top-4 z-10 block w-fit"
    >
      <Link
        href={prevPage}
        className="block w-fit focus:outline-none"
        id="back-button"
      >
        <Image
          src="/assets/arrow-right-up-svgrepo-com.png"
          className="w-12 rotate-[-135deg]"
          alt="Nazad"
          height={60}
          width={60}
        />
      </Link>
    </div>
  );
};

export default BackButton;
