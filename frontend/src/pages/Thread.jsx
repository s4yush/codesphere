import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Byline from '../components/discuss/Byline';
import Comment from '../components/discuss/Comment';
import CommentForm from '../components/discuss/CommentForm';
import Moderation from '../components/Moderation';
import ThreadForm from '../components/discuss/ThreadForm';
import VoteButton from '../components/discuss/VoteButton';
import { TOPICS } from '../components/discuss/topics';
import RichText from '../components/RichText';
import Skeleton from '../components/Skeleton';
import { useUI } from '../context/UIContext';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../hooks/useMeta';
import { timeAgo } from '../utils/format';

export default function Thread() {
  const { id } = useParams();
  return <Conversation key={id} id={id} />;
}

function Conversation({ id }) {
  const { user } = useAuth();
  const { ask, toast } = useUI();
  const navigate = useNavigate();
  const admin = user.role === 'admin';
  const [thread, setThread] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  useMeta(thread?.title || 'Discussion');

  const load = useCallback(() => {
    setError('');
    api.thread(id).then(setThread).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  // Every change answers with the whole thread, so the page shows what was really saved.
  const act = async (promise) => setThread(await promise);
  const actOrShow = (promise) => {
    setError('');
    act(promise).catch((e) => setError(e.message));
  };

  const remove = async () => {
    if (!(await ask({ title: 'Delete this discussion?', text: 'All its comments are deleted too.', action: 'Delete', danger: true }))) return;
    try {
      await api.deleteThread(id);
      toast('Discussion deleted');
      navigate('/discuss', { replace: true });
    } catch (e) {
      setError(e.message);
    }
  };

  if (!thread) {
    return (
      <section className="glass panel">
        {error ? (
          <>
            <p className="err" role="alert">
              {error}
            </p>
            <div className="actions">
              <button className="btn2 primary" type="button" onClick={load}>
                Try again
              </button>
              <Link className="btn2" to="/discuss">
                All discussions
              </Link>
            </div>
          </>
        ) : (
          <Skeleton rows={6} label="Loading the discussion" />
        )}
      </section>
    );
  }

  const open = !thread.locked || admin;
  const top = thread.comments.filter((c) => !c.parentId);
  const comment = (c, parentId) => (
    <Comment key={c.id} comment={c} canReply={open} admin={admin} onReply={() => setReplyTo({ id: c.id, at: parentId, name: c.author.username })} act={act} onError={setError} onBlocked={thread.author.username === c.author.username ? () => navigate('/discuss', { replace: true }) : load} />
  );

  return (
    <div className="stack">
      <section className="glass panel">
        <Link className="back" to={thread.problem ? `/problems/${thread.problem.slug}` : '/discuss'}>
          {thread.problem ? thread.problem.title : 'All discussions'}
        </Link>
        {editing ? (
          <ThreadForm
            initial={{ title: thread.title, body: thread.body, topic: thread.topic }}
            label="Save changes"
            save={async (form) => {
              await act(api.updateThread(id, form));
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <h1>{thread.title}</h1>
            <p className="by">
              {thread.pinned && <span className="tagchip pin">Pinned</span>}
              {thread.locked && <span className="tagchip">Locked</span>}
              <span className="tagchip">{TOPICS[thread.topic]}</span>
              <Byline author={thread.author} />
              <time dateTime={thread.createdAt}>{timeAgo(thread.createdAt)}</time>
              {thread.editedAt && <span>edited</span>}
            </p>
            <RichText text={thread.body} />
            <div className="does">
              <VoteButton votes={thread.votes} voted={thread.voted} send={(on) => api.voteThread(id, on)} onError={setError} />
              {thread.mine && (
                <button type="button" className="linkbtn" onClick={() => setEditing(true)}>
                  Edit
                </button>
              )}
              {(thread.mine || admin) && (
                <button type="button" className="linkbtn" onClick={remove}>
                  Delete
                </button>
              )}
              {admin && (
                <>
                  <button type="button" className="linkbtn" onClick={() => actOrShow(api.admin.updateThread(id, { pinned: !thread.pinned }))}>
                    {thread.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button type="button" className="linkbtn" onClick={() => actOrShow(api.admin.updateThread(id, { locked: !thread.locked }))}>
                    {thread.locked ? 'Unlock' : 'Lock'}
                  </button>
                </>
              )}
              {!thread.mine && <Moderation what="this discussion" target={{ thread: thread.id }} author={thread.author.username} onBlocked={() => navigate('/discuss', { replace: true })} />}
            </div>
          </>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="glass panel">
        <h2>
          {thread.replies} {thread.replies === 1 ? 'reply' : 'replies'}
        </h2>
        {top.map((c) => (
          <div className="branch" key={c.id}>
            {comment(c, c.id)}
            <div className="replies">
              {thread.comments.filter((r) => r.parentId === c.id).map((r) => comment(r, c.id))}
              {replyTo?.at === c.id && (
                <div>
                  <p className="note small">Replying to {replyTo.name}</p>
                  <CommentForm
                    key={replyTo.id}
                    label="Reply"
                    save={async (body) => {
                      await act(api.addComment(id, { body, parentId: replyTo.id }));
                      setReplyTo(null);
                    }}
                    onCancel={() => setReplyTo(null)}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
        {thread.locked && <p className="note">This discussion is locked. New comments are not possible.</p>}
        {open && !replyTo && <CommentForm label="Comment" save={(body) => act(api.addComment(id, { body }))} />}
      </section>
    </div>
  );
}
