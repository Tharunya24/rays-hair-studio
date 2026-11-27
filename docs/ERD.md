# MongoDB collection relationships

```mermaid
erDiagram
  Customer ||--o{ Appointment : books
  Customer ||--o{ Order : places
  ServiceCategory ||--o{ Service : groups
  ProductCategory ||--o{ Product : groups
  Appointment ||--o{ AppointmentService : includes
  Service ||--o{ AppointmentService : selected
  Appointment ||--o{ AppointmentAssignment : assigned
  Staff ||--o{ AppointmentAssignment : performs
  Appointment ||--o{ AppointmentSlot : reserves
  Appointment ||--o{ StaffSlotLock : locks
  Staff ||--o{ StaffSlotLock : unavailable
  Order ||--o{ OrderItem : contains
  Product ||--o{ OrderItem : ordered
  Order ||--o{ Payment : paid_by
```

Prisma represents these as MongoDB collections with ObjectId primary and reference fields. MongoDB references are stored as scalar ObjectIds; Prisma resolves relations at query time. Monetary fields use Decimal128. `AppointmentAssignment` relates only to appointments and staff; product orders do not have staff assignment. `AppointmentSlot` stores unique 15-minute time slices for each one-hour guest booking. `StaffSlotLock` stores unique staff/time slices to prevent overlapping assignments. These uniqueness checks are written transactionally and require a MongoDB replica set such as MongoDB Atlas.
