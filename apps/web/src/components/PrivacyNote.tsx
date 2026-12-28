// 3.44: what the cloud keeps, in plain words (also in docs/PRIVACY.md).
function PrivacyNote() {
  return (
    <details className="text-xs text-muted">
      <summary className="cursor-pointer select-none">Privacy</summary>
      <p className="mt-1">
        With an account, Living Dex stores your email address (to sign you in) and your collections (to sync them). They
        live in this app's own database, readable only by your account. No ads, no tracking, nothing is sold or shared.
        Without an account nothing leaves this device. You can export your data or delete your account at any time.
      </p>
    </details>
  )
}

export default PrivacyNote
