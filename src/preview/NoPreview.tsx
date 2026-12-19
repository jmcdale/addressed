import styles from './PreviewPanel.module.css';

/** Stands in for the preview while the chosen size can't be used. */
export function NoPreview() {
  return (
    <section className={styles.panel} aria-label="Preview">
      <p className={styles.empty}>
        Your envelope will appear here once its width and height are within the limits.
      </p>
    </section>
  );
}
