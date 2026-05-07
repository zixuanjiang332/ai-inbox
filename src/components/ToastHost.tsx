interface ToastHostProps {
  message: string | null;
}

export default function ToastHost({ message }: ToastHostProps) {
  if (!message) {
    return null;
  }

  return (
    <div className="toast-host" role="status" aria-live="polite">
      <div className="toast-card">{message}</div>
    </div>
  );
}
