import { memo, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import 'highlight.js/styles/github-dark.css'
import Icon from './Icon'
import './Markdown.css'

function renderUserMessage(text) {
  // User input stays literal except for the existing fenced code formatting.
  return text.split(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm).map((part, index) => {
    if (index % 2 === 0) return part
    return <pre key={index}><code>{part}</code></pre>
  })
}

function CopyButton({ label, getText }) {
  const [status, setStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(getText())
      setStatus('Copied')
    } catch {
      setStatus('Copy failed')
    }
    setTimeout(() => setStatus(''), 2000)
  }

  return (
    <button className="copy" onClick={copy} aria-live="polite">
      <Icon name={status === 'Copied' ? 'check' : 'copy'} size={15} />
      {status || label}
    </button>
  )
}

const languageNames = {
  js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
  py: 'Python', python: 'Python', java: 'Java', json: 'JSON', html: 'HTML',
  css: 'CSS', sql: 'SQL', xml: 'XML', cpp: 'C++', csharp: 'C#'
}

function CodeBlock({ node, children }) {
  const preRef = useRef(null)
  const classes = node.children[0]?.properties?.className || []
  const language = classes.find(name => name.startsWith('language-'))?.slice(9)
  const label = Object.hasOwn(languageNames, language) ? languageNames[language] : language

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>{label || 'Plain text'}</span>
        <CopyButton
          label="Copy Code"
          getText={() => preRef.current.textContent.replace(/\n$/, '')}
        />
      </div>
      <pre ref={preRef}>{children}</pre>
    </div>
  )
}

const components = {
  pre: CodeBlock,
  table({ children }) {
    return <div className="table-scroll"><table>{children}</table></div>
  },
  a({ href, children }) {
    if (!href) return children
    if (href.startsWith('#')) return <a href={href}>{children}</a>
    if (!/^(https?:\/\/|mailto:)/i.test(href)) return children
    return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
  },
  img({ alt }) {
    return alt || null
  },
}

const highlightOptions = {
  detect: true,
  subset: ['javascript', 'java', 'python', 'json', 'xml', 'css', 'sql', 'bash', 'cpp', 'go'],
  plainText: ['text', 'txt', 'plaintext']
}

// Streaming changes the latest reply. Avoid parsing earlier replies again.
const AssistantMarkdown = memo(function AssistantMarkdown({ text }) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[[rehypeHighlight, highlightOptions]]}
      components={components}
    >
      {text}
    </Markdown>
  )
})

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user'

  return (
    <article className={message.role} aria-label={isUser ? 'You' : 'OmniBot'}>
      {!isUser && (
        <strong className="author"><img className="logo" src="/omnibot.svg" width="24" alt="" />OmniBot</strong>
      )}
      <div className="message-text">
        {isUser ? renderUserMessage(message.text) : <AssistantMarkdown text={message.text} />}
      </div>
      {['failed', 'stopped'].includes(message.status) && <small>Response {message.status}</small>}
      {message.text && <CopyButton label="Copy" getText={() => message.text} />}
    </article>
  )
}
