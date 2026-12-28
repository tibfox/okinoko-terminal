import Avatar from '../../ui/Avatar.jsx'

const CREATOR = 'tibfox'

export default function AboutContent() {
  return (
    <div className="about">
      <div className="about__who">
        <Avatar username={CREATOR} size={140} link={`https://ecency.com/@${CREATOR}`} />
        <span>@{CREATOR}</span>
      </div>
      <p>
        This terminal and the Ōkinoko smart contracts are created by <b>@{CREATOR}</b>. If you want to
        support his development work, feel free to send him a donation on Magi or Hive. Every bit of
        help is deeply appreciated.
      </p>
    </div>
  )
}
