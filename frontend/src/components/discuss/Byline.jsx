import { Link } from 'react-router-dom';

export default function Byline({ author }) {
  return (
    <>
      <Link className="who" to={`/u/${author.username}`}>
        {author.username}
      </Link>
      {author.admin && <span className="tagchip pin">Admin</span>}
    </>
  );
}
