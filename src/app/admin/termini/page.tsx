import { getAllAppointments } from "~/lib/getAllAppointments";
import AppointmentsTable from "~/components/tables/appointments/AppointmentsTable";
import { appointmentReadWhere } from "~/lib/authorization/scopes";
import { getDashboardPageContext } from "~/lib/location/context";

const TerminiPage = async () => {
  const context = await getDashboardPageContext();
  const appointments = await getAllAppointments(appointmentReadWhere(context));
  return (
    <div>
      <h1>Termini</h1>
      <p>Svi termini</p>
      <AppointmentsTable appointments={appointments} />
    </div>
  );
};

export default TerminiPage;
