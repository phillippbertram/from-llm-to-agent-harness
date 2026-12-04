import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses } from 'ai';
import { useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';

// A result from the MCP server arrives wrapped as { type: 'text', text }. We show the text.
function plain(output: unknown) {
  if (typeof output === 'string') return output;
  const value = output as { type?: string; text?: string } | undefined;
  return value?.type === 'text' ? value.text : JSON.stringify(output);
}

function Chat() {
  const [text, setText] = useState('');
  // The hook holds the messages, sends them to the endpoint and reads the stream that comes
  // back. The page only draws what is in `messages`.
  const { messages, sendMessage, addToolApprovalResponse, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/chat' }),
    // After a yes or a no the hook calls the endpoint again, and the paused run continues.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const busy = status === 'submitted' || status === 'streaming';

  function send(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setText('');
  }

  // Everything that is not text: the tool calls, their results and the open questions.
  const events = messages.flatMap((message) =>
    message.parts.flatMap((part, index) => {
      const key = `${message.id}-${index}`;
      if (part.type !== 'dynamic-tool') return [];
      const call = `${part.toolName}(${JSON.stringify(part.input ?? {})})`;
      const result =
        part.state === 'output-available'
          ? plain(part.output)
          : part.state === 'output-error'
            ? part.errorText
            : part.state === 'approval-requested'
              ? 'waiting for a decision'
              : part.state === 'output-denied'
                ? 'not approved'
                : 'running';
      return [{ key, label: call, result }];
    }),
  );

  return (
    <main>
      <section className="chat" aria-label="Chat">
        <h1>Coffee shop</h1>
        <ol className="messages">
          {messages.map((message) => (
            <li key={message.id} className={message.role}>
              {message.parts.map((part, index) => {
                if (part.type === 'text') return <p key={index}>{part.text}</p>;
                // An action that waits: the question of chapter 7, as two buttons.
                if (part.type === 'dynamic-tool' && part.state === 'approval-requested') {
                  const { id } = part.approval;
                  return (
                    <div key={index} className="approval">
                      <p>
                        Run <code>{`${part.toolName}(${JSON.stringify(part.input)})`}</code>?
                      </p>
                      <button onClick={() => addToolApprovalResponse({ id, approved: true })}>
                        Yes
                      </button>
                      <button onClick={() => addToolApprovalResponse({ id, approved: false })}>
                        No
                      </button>
                    </div>
                  );
                }
                return null;
              })}
            </li>
          ))}
        </ol>
        {error && <p className="error">{error.message}</p>}
        <form onSubmit={send}>
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Where is my order A-1042?"
            aria-label="Message"
          />
          <button disabled={busy}>Send</button>
        </form>
      </section>
      <aside aria-label="What the harness did">
        <h2>What the harness did</h2>
        <ol className="events">
          {events.map((event) => (
            <li key={event.key}>
              <code>{event.label}</code>
              <code className="result">{event.result}</code>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Chat />);
