import styles from "./discount-tag.module.css"

export function DiscountTag({ className }: { className: string }) {
  return (
    <div className={`${styles.tag} pointer-events-none absolute rounded-xl text-center font-bold text-white shadow-lg ${className}`}>
      <svg className={styles.cord} aria-hidden="true" viewBox="0 0 90 55">
        <circle cx="78" cy="28" r="10" fill="#bfbab1" stroke="#403b33" strokeWidth="2" />
        <circle cx="78" cy="28" r="6" fill="#f4ebdb" stroke="#726a5e" strokeWidth="1.5" />
        <path d="M 77 27 C 58 16 24 2 12 10 C -3 19 1 39 17 46 C 36 54 57 45 77 29" fill="none" stroke="#26211e" strokeLinecap="round" strokeWidth="2.5" />
      </svg>
      <span className="sr-only">20% off. </span>
      <span aria-hidden="true" className={styles.amount}>
        <span className={styles.number}>20</span>
        <span className={styles.suffix}><span>%</span>OFF</span>
      </span>
      <span className={styles.caption}>base home construction only</span>
    </div>
  )
}
