import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { ArrowRightIcon, BoxIcon, ReceiptIcon, UsersIcon } from '../../components/icons'

const DESTINATIONS = [
  {
    to: '/admin/weavers',
    title: 'Weaver Details',
    description:
      'Maintain the people who weave for the business, with server-generated W-series IDs.',
    icon: UsersIcon,
  },
  {
    to: '/admin/inventory',
    title: 'Inventory',
    description:
      'Record sarees with their HSN code, amount and the weaver they belong to.',
    icon: BoxIcon,
  },
  {
    to: '/admin/accounts',
    title: 'Accounts & Billing',
    description:
      'Prepare a bill once, save it to an account ledger and print the matching invoice.',
    icon: ReceiptIcon,
  },
] as const

export function HomePage() {
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Dashboard"
        description="Choose where to work. Weaver and inventory records feed the billing workspace."
      />

      <div className="home-grid">
        {DESTINATIONS.map((destination) => {
          const Icon = destination.icon
          return (
            <Link className="home-card" to={destination.to} key={destination.to}>
              <span className="home-card__icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <h2 className="home-card__title">{destination.title}</h2>
              <p className="home-card__text">{destination.description}</p>
              <span className="home-card__link">
                Open workspace
                <ArrowRightIcon size={16} />
              </span>
            </Link>
          )
        })}
      </div>
    </>
  )
}
