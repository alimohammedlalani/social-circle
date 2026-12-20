# Model decisions

The frontend contract is authoritative. Storage uses its existing enum strings: `forming/active/closed` circles, `provisional/active/left` memberships, `clean/flagged/removed` moderation, the existing activity names, and `open/forming/closed` projects. The later schema request used alternate terms; those were not persisted to avoid an API translation layer and accidental contract drift.
