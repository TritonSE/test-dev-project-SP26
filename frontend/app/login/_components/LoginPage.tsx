"use client";

/* eslint-disable perfectionist/sort-imports */
import Image from "next/image";
import { useEffect, useState } from "react";

import DropdownArrow from "@/public/Vector.svg";

import AuthLayout from "./AuthLayout";
import ProfilePicturePrompt from "./ProfilePicturePrompt";
import styles from "./loginPage.module.css";
import { useSession } from "../../providers/SessionProvider";

import type { StaticImageData } from "next/image";
/* eslint-enable perfectionist/sort-imports */

type Member = {
  name: string;
  _id: string;
  team: string;
  isPVP: boolean;
  photoUrl: string | null;
};

// Add props type
type LoginPageProps = {
  onBack: () => void;
  onLoginAsAdmin: () => void;
  onContinue: (memberName: string) => void;
};

export default function LoginPage({ onBack, onLoginAsAdmin, onContinue }: LoginPageProps) {
  const { setMember } = useSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [_selectedName, setSelectedName] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profileMember, setProfileMember] = useState<Member | null>(null);

  useEffect(() => {
    async function loadMembers() {
      try {
        const res = await fetch("/api/members");
        if (!res.ok) {
          throw new Error("Failed to fetch members");
        }
        const data = (await res.json()) as Member[];
        setMembers(data);
      } catch (error) {
        console.error("Error fetching members:", error);
      }
    }

    void loadMembers();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as HTMLElement;

      if (
        !target.closest(`.${styles.dropdownWrapper}`) &&
        !target.closest(`.${styles.dropdownList}`)
      ) {
        setDropdownOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchTerm === "") {
      setDropdownOpen(false);
    }
  }, [searchTerm]);

  const uniqueMembers = Array.from(new Map(members.map((m) => [m._id, m])).values());

  const filteredMembers = uniqueMembers.filter((m) => {
    const fullName = m.name.toLowerCase().trim();
    const search = searchTerm.toLowerCase().trim();
    return fullName.startsWith(search);
  });

  const handleContinue = async () => {
    if (!_selectedName) return;

    const selectedMember = members.find((member) => member.name === _selectedName);
    if (!selectedMember) return;

    try {
      const res = await fetch("/api/config/select-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ memberId: selectedMember._id }),
      });

      if (!res.ok) return;

      setMember(selectedMember);

      if (selectedMember.photoUrl) {
        onContinue(_selectedName);
      } else {
        setProfileMember(selectedMember);
      }
    } catch (error) {
      console.error("Unable to select member:", error);
    }
  };

  if (profileMember) {
    return (
      <ProfilePicturePrompt
        member={profileMember}
        onBack={() => setProfileMember(null)}
        onComplete={onContinue}
      />
    );
  }

  return (
    <AuthLayout
      title="Welcome!"
      titleSize="large"
      subtitle="Log in and start tracking social points"
      onContinue={handleContinue}
      onBack={onBack}
      secondaryAction={
        <button className={styles.loginAdminButton} onClick={onLoginAsAdmin} type="button">
          Log in as Admin
        </button>
      }
    >
      <div>
        <span className={styles.label}>Name</span>
        <div className={styles.dropdownWrapper}>
          <div
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={`${styles.inputBox} ${dropdownOpen ? styles.inputBoxOpen : ""}`}
          >
            <input
              type="text"
              placeholder="John Doe"
              value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const value = e.target.value;
                setSearchTerm(value);
                setDropdownOpen(value.length > 0);
              }}
              className={styles.input}
            />

            <Image
              src={DropdownArrow as StaticImageData}
              alt="dropdown arrow"
              className={`${styles.dropdownArrow} ${!dropdownOpen ? styles.arrowOpen : ""}`}
            />

            <span className={`${styles.helper} ${dropdownOpen ? styles.helperHidden : ""}`}>
              Enter your name
            </span>
          </div>
          {dropdownOpen && (
            <div className={`${styles.dropdownList} ${styles.dropdownOpen}`}>
              {filteredMembers.length > 0 ? (
                filteredMembers.map((m) => (
                  <button
                    key={m._id}
                    onClick={() => {
                      setSelectedName(m.name);
                      setSearchTerm(m.name);
                      setDropdownOpen(false);
                    }}
                    className={styles.dropdownItem}
                    type="button"
                  >
                    {m.name}
                  </button>
                ))
              ) : (
                <div className={styles.noResults}>No matching names</div>
              )}
            </div>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
