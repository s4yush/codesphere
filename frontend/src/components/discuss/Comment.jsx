import { useState } from 'react';
import { api } from '../../api/client';
import { useUI } from '../../context/UIContext';
import { timeAgo } from '../../utils/format';
import Moderation from '../Moderation';
import RichText from '../RichText';
import Byline from './Byline';
import CommentForm from './CommentForm';
import VoteButton from './VoteButton';

// act(promise) saves a change and shows the thread the server answers with.
export default function Comment({ comment, canReply, admin, onReply, act, onError, onBlocked }) {
  const { ask } = useUI();
  const [editing, setEditing] = useState(false);

  if (comment.deleted) return <p className="empty">This comment was deleted.</p>;
  if (comment.hidden) return <p className="empty">You blocked the author of this comment.</p>;

  const remove = async () => {
    if (await ask({ title: 'Delete this comment?', action: 'Delete', danger: true })) act(api.deleteComment(comment.id)).catch((e) => onError(e.message));
  };

  return (
    <article className="comment">
      <p className="by">
        <Byline author={comment.author} /> <time dateTime={comment.createdAt}>{timeAgo(comment.createdAt)}</time>
        {comment.editedAt && <span>edited</span>}
      </p>
      {editing ? (
        <CommentForm
          initial={comment.body}
          label="Save"
          save={async (body) => {
            await act(api.updateComment(comment.id, body));
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <RichText text={comment.body} />
          <div className="does">
            <VoteButton votes={comment.votes} voted={comment.voted} send={(on) => api.voteComment(comment.id, on)} onError={onError} />
            {canReply && (
              <button type="button" className="linkbtn" onClick={onReply}>
                Reply
              </button>
            )}
            {comment.mine && (
              <button type="button" className="linkbtn" onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            {(comment.mine || admin) && (
              <button type="button" className="linkbtn" onClick={remove}>
                Delete
              </button>
            )}
            {!comment.mine && <Moderation what="this comment" target={{ comment: comment.id }} author={comment.author.username} onBlocked={onBlocked} />}
          </div>
        </>
      )}
    </article>
  );
}
