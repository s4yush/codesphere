export default function ErrorNote({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="actions">
      <p className="err" role="alert">
        {message}
      </p>
      {onRetry && (
        <button className="btn2 slim" type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
