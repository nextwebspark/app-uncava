# Business development

An **agency** workspace's side of the work that is not a search: the companies it works for or wants to, the people who
decide there, and what it has agreed with them. The mockups are `../uncava-design/BusinessDevelopment.dc.html` and the
pages it links; the module is being built in phases on `bd-development`, and only **Companies** is built so far.

An in-house (`COMPANY`) workspace has none of it: no nav item, `/companies` goes to its business units, and every
`/api/v1/business-development/**` route answers the 404 of a route that does not exist (`AgencyOnlyInterceptor`). A
client seat reaches none of it either (`CLIENT_RECORD_MANAGE`).

## Companies

The page takes the place of Clients in an agency; an old `/clients?client=` link opens the same record on it. In-house
workspaces keep `/clients` as it was.

- **One row above the list**, as Strategy and In universe have (`CompaniesToolbar`): Companies | People, the search,
  Columns, Add company. The topbar names the page, so it draws no heading of its own. Live clients are listed first,
  then prospects, then past clients.
- **A company is the client record.** `app_lm_client` carries the relationship, owner, group and off-limits term (V293),
  so a prospect, a client and a past client are one row that never moves or is copied. `project` owns it
  (`CompanyRelationshipService`); `businessdevelopment` owns the people at the company and its placements.
- **Its facts are the universe's.** Add company searches the same company database Strategy does and stores the id and a
  snapshot. A company typed in by hand has a website and country of the agency's own to edit; a picked one does not.
- **A fact is changed where it is read, as on a person's panel** (#1796): the status is a dropdown in the list and in the
  panel's header (`CompanyStatusPicker`, `PUT …/status`, with an Undo that gives a client its date back), the owner a
  dropdown beside it (`PUT …/owner`). The pencil on the name opens name, industry, city and group in place, and Edit on
  Relationship opens the client-since date (`CompanySectionEditor`, `?edit=`); both send the whole record, their own
  fields over the company as it is held then. There is no Edit company dialog: the row's ⋯ opens the panel at the same
  fields, and Archive company is on that menu, for an admin. An archived company offers none of it.
- **Status** is Prospect, Active client or Past client. A live search makes a company an active client; twelve months
  without one makes it a past client (`QuietClientSweep`, nightly). A status chosen by hand holds until then.
- **Views**: All, Mine, Prospects, Active clients, Past clients, Archived (once there is one), and under Needs
  attention, Gone quiet (90 days since anyone called, met or wrote; never contacted is not quiet) and Off-limits ending
  soon (within 90 days).
- **People** are the workspace's own `Person` rows with a part in the decision (`app_lm_company_person`): decision-maker,
  champion, influencer or other. A name already known there asks "same person?" before a second record is made, for a
  person and for a placement alike (`CompanyPersonFiling`). They are mapped to no position, so Candidates lists them only
  once they are on one, or are listed at no company any more (source "Company contact"). They are in a subject-access
  export. An archived company keeps its people; the grid draws them with their company.
- **Contact is read, never kept**: last contact, meetings in twelve months, who knows them and the Activity tab are the
  same calls, meetings, emails and messages the people's own records hold (`CompanyContactQuery`).

### Off-limits

It covers **sourcing only**: a firm may always pitch to a company it cannot recruit from, so every sentence about it opens
with "You can pitch for work here".

- A term is *while a search is live*, *until a date*, or none, with a reason, for the company or its whole group.
  `OffLimitsReader` answers what holds today, by the workspace's own calendar (`WorkspaceCalendar`); a group's term
  reaches every company in it.
- A **placement** (`app_lm_placement`) may set twelve months from its start date (`sets_off_limits`). That year is read
  off the placement every time and never written on the company, so the later of it and the term agreed by hand holds, and
  editing or removing the placement leaves the agreed term as it was. Setting a term by hand ends what earlier placements
  set.
- Marking a candidate Placed files the placement itself (`PlacementFollower`); moving them off Placed, or off the
  position, takes it back. An earlier one is typed in on the Positions tab, which is also how an agency that was an
  in-house team adds the placements made before it switched: changing a workspace's kind files nothing.
- A placement made on a position is changed or removed only by somebody who works that position; anyone else sees it
  without its title.
- **It is a warning, never a block.** `SourcingFlag` draws it in Strategy's results, a position's companies and Find
  executives, matching on the company database id, and by website then name only where either side has none. A client seat
  is not told of it.

### Groups

Companies of one workspace that share a group name, whatever its case, are one group. Link to a group names it and picks
who is in it; the drawer draws the group with each company's status.

## Left for later phases

Deals and the pipeline (2), commercials and Won (3), logging activity (4), campaigns (5, 6), keep in touch, the dashboard
and proposals (7). Until then the page draws no Open deals column, no Deals tab (Positions stands in, with the
placements) and no New deal, Ask for an intro or Find email.
