import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/PageHeader'
import { useActiveYear } from '../../lib/use-active-year'
import {
  ArrowRightIcon,
  BoxIcon,
  DatabaseIcon,
  ReceiptIcon,
  UsersIcon,
} from '../../components/icons'

const DESTINATIONS = [
  {
    to: '/admin/customers',
    title: 'Masters',
    description:
      'Maintain customer, supplier, weaver and financial-year records in one place.',
    icon: DatabaseIcon,
  },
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
    to: '/admin/sp-arul-baalaji-silks/sales-entry',
    title: 'Sales & Billing',
    description:
      'Create sales bills, print invoices and view reports for S P Arul Baalaji Silks.',
    icon: ReceiptIcon,
  },
  {
    to: '/admin/weavers-sarees',
    title: 'Sarees Entry',
    description:
      'Record saree entries from weavers with codes, quantities and images.',
    icon: BoxIcon,
  },
] as const

export function HomePage() {
  const financialYear = useActiveYear()
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Dashboard"
        description="Choose where to work. Weaver and inventory records feed the billing workspace."
      />

      <section className="home-overview" aria-label="Workspace overview">
        <div>
          <span className="home-overview__label">Current business</span>
          <strong className="home-overview__value">S P ARULBAALAAJI SILK</strong>
        </div>
        <div>
          <span className="home-overview__label">Financial year</span>
          <strong className="home-overview__value">{financialYear}</strong>
        </div>
        <div>
          <span className="home-overview__label">Sales companies</span>
          <strong className="home-overview__value">2 companies</strong>
        </div>
      </section>

      <p className="home-section-label">Open a workspace</p>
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
