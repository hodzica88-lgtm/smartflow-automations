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
        <img src="/varnito-gold-emblem.png" alt="" />
      </span>
      <span>
        <span className={styles.word}>Varnito</span>
        {subtitle ? <span className={styles.muted}> · {subtitle}</span> : null}
      </span>
    </Link>
  );
}
