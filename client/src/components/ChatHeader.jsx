import Icon from './Icon'

export default function ChatHeader({ model, title, sidebarOpen, onOpen }) {
  return (
    <header>
      {!sidebarOpen && (
        <button className="icon-button" aria-label="Open sidebar" onClick={onOpen}>
          <Icon name="panel" size={20} />
        </button>
      )}
      <h1>{title}</h1>
      <button className="model" disabled title="Model selection coming later">
        <span className="provider-dot" />
        <span className="model-name">{model} (Local)</span>
        <Icon name="down" size={15} />
      </button>
    </header>
  )
}
