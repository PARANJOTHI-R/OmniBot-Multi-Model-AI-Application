import Icon from './Icon'

const sampleHistory = [
  { period: 'Today', titles: ['React hooks explained', 'Debugging an API request', 'Python list comprehensions'] },
  { period: 'Yesterday', titles: ['SQL vs NoSQL databases', 'Building a REST API', 'CSS grid layout tips'] },
  { period: 'Previous 7 days', titles: ['Portfolio project ideas', 'Understanding async/await', 'Git branching strategies'] },
]

export default function Sidebar({
  onClose, onNewChat, darkMode, onToggleTheme, classicDesign, onToggleDesign,
}) {
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside>
        <div className="brand">
          <img className="logo" src="/omnibot.svg" alt="" width="32" />
          OmniBot
          <button className="icon-button" aria-label="Close sidebar" onClick={onClose}>
            <Icon name="panel" size={20} />
          </button>
        </div>
        <button className="new-chat" onClick={onNewChat}>
          <Icon name="plus" size={20} /> New Chat
        </button>
        <section className="history" aria-label="Sample conversation history">
          {sampleHistory.map(group => (
            <div key={group.period}>
              <h2>{group.period}</h2>
              <ul>
                {group.titles.map(title => (
                  <li key={title}><Icon name="chat" size={17} />{title}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        <div className="sidebar-footer">
          <button className="design-toggle" onClick={onToggleDesign}>
            <Icon name="restore" size={20} />
            {classicDesign ? 'Use new design' : 'Use previous design'}
          </button>
          <button className="theme-toggle" role="switch" aria-checked={darkMode} onClick={onToggleTheme}>
            <Icon name="moon" size={20} /> Dark mode
            <span className="switch-track" aria-hidden="true" />
          </button>
          <div className="settings"><Icon name="settings" size={20} /> Settings</div>
        </div>
      </aside>
    </>
  )
}
