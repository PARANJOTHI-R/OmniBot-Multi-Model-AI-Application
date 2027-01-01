import Icon from './Icon'

export default function ChatHeader({
  title, sidebarOpen, onOpen, groups, selection, onSelect, onRefresh, onRename, disabled
}) {
  return (
    <header>
      {!sidebarOpen && (
        <button className="icon-button" aria-label="Open sidebar" onClick={onOpen}>
          <Icon name="panel" size={20} />
        </button>
      )}
      <h1>{title}</h1>
      {onRename && (
        <button className="icon-button" aria-label="Rename conversation" title="Rename conversation" onClick={onRename}>✎</button>
      )}
      <select className="model" aria-label="Provider and model" value={selection}
        onChange={event => onSelect(event.target.value)} disabled={disabled || !groups}>
        <option disabled value="">{groups ? 'Select model' : 'Loading models…'}</option>
        {groups?.map(({ provider, models, error }) => {
          const label = provider === 'ollama' ? 'Ollama' : 'Gemini'
          return (
            <optgroup key={provider} label={label}>
              {!models.length && <option disabled>{error || 'No models available'}</option>}
              {models.map(model => (
                <option key={model} value={provider + '/' + model}>{label} · {model}</option>
              ))}
            </optgroup>
          )
        })}
      </select>
      <button className="icon-button" title="Refresh models" aria-label="Refresh models" onClick={onRefresh}>↻</button>
    </header>
  )
}
