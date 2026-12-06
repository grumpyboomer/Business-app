import { Navigate, Route } from 'react-router-dom'
import AppShell from './components/shell/AppShell'
import Assistant from './pages/Assistant'
import ChatInbox from './pages/chat/ChatInbox'
import Thread from './pages/chat/Thread'
import { useUnreadTotal } from './components/chat/inboxStore'
import { useJourney } from './state/JourneyContext'
import Bookings from './pages/bookings/Bookings'
import Pass from './pages/bookings/Pass'
import DemoSettings from './pages/demo/DemoSettings'
import Explore from './pages/explore/Explore'
import HostHome from './pages/host/HostHome'
import { LabIndex, LabOption } from './pages/lab/Lab'
import Availability from './pages/owner/Availability'
import Earnings from './pages/owner/Earnings'
import ListSpace from './pages/owner/ListSpace'
import PriceSuggestion from './pages/owner/PriceSuggestion'
import VerifyGoLive from './pages/owner/VerifyGoLive'
import Privacy from './pages/Privacy'
import Book from './pages/renter/Book'
import Confirmation from './pages/renter/Confirmation'
import DescribeEvent from './pages/renter/DescribeEvent'
import Matches from './pages/renter/Matches'
import SpacePage from './pages/renter/SpacePage'
import TourPage from './pages/tour/TourPage'
import OwnerProfile from './pages/renter/OwnerProfile'
import SavedSpaces from './pages/renter/SavedSpaces'
import Welcome from './pages/Welcome'
import Account from './pages/account/Account'
import OwnerSpaces from './pages/owner/OwnerSpaces'
import OwnerRequests from './pages/owner/OwnerRequests'
// owner-ux imports
import HostAvailability from './pages/owner/HostAvailability'
import HostPrice from './pages/owner/HostPrice'
import RequestDetail from './pages/owner/RequestDetail'
import SpaceManage from './pages/owner/SpaceManage'
import SpaceVendors from './pages/owner/SpaceVendors'
// vendor imports
import VendorCatalogue from './pages/vendor/VendorCatalogue'
import VendorEarnings from './pages/vendor/VendorEarnings'
import VendorOrderDetail from './pages/vendor/VendorOrderDetail'
import VendorOrders from './pages/vendor/VendorOrders'
import VendorToday from './pages/vendor/VendorToday'

/**
 * Route map of the iPhone shell (DECISION-BRIEF §6; owners in docs/iphone/OWNERSHIP.md).
 * Each route renders in its own page frame inside <AppShell> (stack, tab bar, nav bar).
 *
 * Start:        /welcome (log in, sign up, or a demo account; every visit starts here)
 * Renter menu (lib/tabs.ts):
 *   Explore:    /  ·  /find  ·  /matches  ·  /space/:id  ·  /space/:id/tour (full screen)  ·  /owners/:id  ·  /book/:id
 *   Bookings:   /bookings  ·  /bookings/:ref (pass)  ·  /confirmation (→ /bookings/:ref, space-booking)
 *   Chat:       /chat  ·  /chat/assistant (Masa7a assistant; /assistant redirects here)  ·  /chat/:threadId
 *   Account:    /account
 * Owner menu:
 *   Today:      /host
 *   Spaces:     /owner/spaces  ·  /owner/list  ·  /owner/price  ·  /owner/availability  ·  /owner/verify
 *   Requests:   /owner/requests
 *   Chat:       /owner/chat  ·  /owner/chat/assistant  ·  /owner/chat/:threadId
 *   Account:    /owner/account  (Earnings: /owner/earnings, a screen under Today since Chat took its tab)
 * Vendor menu:
 *   Today:      /vendor
 *   Orders:     /vendor/orders  ·  /vendor/orders/:id
 *   Catalogue:  /vendor/catalogue
 *   Chat:       /vendor/chat  ·  /vendor/chat/assistant  ·  /vendor/chat/:threadId
 *   Account:    /vendor/account  (Earnings: /vendor/earnings, a screen under Today)
 * No tab bar:   /welcome  ·  /demo  ·  /privacy  ·  /lab/* (hidden design lab)
 */
const routes = (
  <>
    <Route index element={<Explore />} />
    <Route path="find" element={<DescribeEvent />} />
    <Route path="matches" element={<Matches />} />
    <Route path="space/:id" element={<SpacePage />} />
    <Route path="space/:id/tour" element={<TourPage />} />
    <Route path="owners/:id" element={<OwnerProfile />} />
    <Route path="book/:id" element={<Book />} />
    <Route path="bookings" element={<Bookings />} />
    <Route path="bookings/:ref" element={<Pass />} />
    <Route path="confirmation" element={<Confirmation />} />
    <Route path="welcome" element={<Welcome />} />
    <Route path="assistant" element={<Navigate to="/chat/assistant" replace />} />
    <Route path="chat" element={<ChatInbox role="renter" />} />
    <Route path="chat/assistant" element={<Assistant />} />
    <Route path="chat/:threadId" element={<Thread />} />
    <Route path="owner/chat" element={<ChatInbox role="owner" />} />
    <Route path="owner/chat/assistant" element={<Assistant />} />
    <Route path="owner/chat/:threadId" element={<Thread />} />
    <Route path="vendor/chat" element={<ChatInbox role="vendor" />} />
    <Route path="vendor/chat/assistant" element={<Assistant />} />
    <Route path="vendor/chat/:threadId" element={<Thread />} />
    <Route path="account" element={<Account role="renter" />} />
    <Route path="owner/account" element={<Account role="owner" />} />
    <Route path="owner/spaces" element={<OwnerSpaces />} />
    <Route path="owner/requests" element={<OwnerRequests />} />
    <Route path="host" element={<HostHome />} />
    <Route path="owner/list" element={<ListSpace />} />
    <Route path="owner/price" element={<PriceSuggestion />} />
    <Route path="owner/availability" element={<Availability />} />
    <Route path="owner/verify" element={<VerifyGoLive />} />
    <Route path="owner/earnings" element={<Earnings />} />
    {/* renter-ux routes: new renter screens go here */}
    <Route path="account/saved" element={<SavedSpaces />} />

    {/* owner-ux routes: new owner screens go here */}
    <Route path="owner/spaces/:id" element={<SpaceManage />} />
    <Route path="owner/spaces/:id/price" element={<HostPrice />} />
    <Route path="owner/spaces/:id/availability" element={<HostAvailability />} />
    <Route path="owner/requests/:id" element={<RequestDetail />} />
    <Route path="owner/requests/vendor/:id" element={<VendorOrderDetail viewer="owner" />} />
    <Route path="owner/spaces/:id/vendors" element={<SpaceVendors />} />

    {/* vendor routes */}
    <Route path="vendor" element={<VendorToday />} />
    <Route path="vendor/orders" element={<VendorOrders />} />
    <Route path="vendor/orders/:id" element={<VendorOrderDetail viewer="vendor" />} />
    <Route path="vendor/catalogue" element={<VendorCatalogue />} />
    <Route path="vendor/earnings" element={<VendorEarnings />} />
    <Route path="vendor/account" element={<Account role="vendor" />} />

    <Route path="demo" element={<DemoSettings />} />
    <Route path="privacy" element={<Privacy />} />
    {/* Hidden design lab: never linked from the app. */}
    <Route path="lab" element={<LabIndex />} />
    <Route path="lab/:screen/:option" element={<LabOption />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export default function App() {
  // The Chat tab dot (UI-C2): the shell hides it while Chat is the active tab.
  const { state } = useJourney()
  const unread = useUnreadTotal(state.account?.role ?? 'renter')
  return <AppShell routes={routes} chatUnread={Boolean(state.account) && unread > 0} />
}
