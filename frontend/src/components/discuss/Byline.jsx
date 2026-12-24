import { Link } from 'react-router-dom';
import Avatar from '../Avatar';

export default function Byline({ author }) {
  return (
    <>
      <Avatar name={author.username} photo={author.avatar} size="sm" />
      <Link className="who" to={`/u/${author.username}`}>
        {author.username}
      </Link>
      {author.admin && <span className="tagchip pin">Admin</span>}
    </>
  );
}
