import { useState } from 'react';

const SAMPLE_STUDENTS = [
  { id: 'STU-101', name: 'Aarav Sharma', course: 'Full Stack Web', status: 'Active' },
  { id: 'STU-102', name: 'Priya Nair', course: 'Cloud & AWS', status: 'Active' },
  { id: 'STU-103', name: 'Rohan Verma', course: 'React & Node', status: 'Active' },
  { id: 'STU-104', name: 'Meera Iyer', course: 'DynamoDB Design', status: 'Graduated' },
];

export default function Students() {
  const [query, setQuery] = useState('');

  const filtered = SAMPLE_STUDENTS.filter(
    (student) =>
      student.name.toLowerCase().includes(query.toLowerCase()) ||
      student.course.toLowerCase().includes(query.toLowerCase()) ||
      student.id.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 text-slate-900 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Students Directory
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Enrolled learners and active training cohorts at Shiwansh Solution.
          </p>
        </div>
        <input
          type="search"
          placeholder="Filter students..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Filter students"
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((student) => (
              <tr key={student.id} className="hover:bg-slate-50/80">
                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                  {student.id}
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {student.name}
                </td>
                <td className="px-4 py-3 text-slate-700">{student.course}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      student.status === 'Active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {student.status}
                  </span>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="4" className="px-4 py-6 text-center text-slate-500">
                  No matching students found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
