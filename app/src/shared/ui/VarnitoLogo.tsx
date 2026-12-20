import Image from "next/image";
import Link from "next/link";

import styles from "./VarnitoLogo.module.css";

type VarnitoLogoProps = {
  href?: string;
  subtitle?: string;
};

export default function VarnitoLogo({ href = "/", subtitle }: VarnitoLogoProps) {
  return (
    <Link className={styles.logo} href={href}>
      <span className={styles.mark} aria-hidden="true">
        <Image src="/varnito-gold-emblem.png" alt="Varnito" width={2172} height={724} unoptimized />
      </span>
      {subtitle ? <span className={styles.muted}>{subtitle}</span> : null}
    </Link>
  );
}
