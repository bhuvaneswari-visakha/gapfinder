export default function How() {
  return (
    <div className="stack">
      <section className="card">
        <h2>How GapFinder uses AI</h2>
        <p>The app is built so that <b>retrieval</b> (finding facts in the student's own material) and <b>generation</b> (writing text) are separate steps. The model never answers from memory.</p>
        <div className="flow">
          <div><span className="fn">1</span><b>Upload</b><small>Split by section, keep source</small></div>
          <div><span className="fn">2</span><b>Retrieve</b><small>Embeddings and similarity search</small></div>
          <div><span className="fn">3</span><b>Generate</b><small>Model sees only retrieved passages</small></div>
          <div><span className="fn">4</span><b>Validate</b><small>Citations checked against retrieved chunks</small></div>
        </div>
      </section>
      <section className="card">
        <h2>Where each part is used</h2>
        <table>
          <thead><tr><th>Feature</th><th>Retrieval</th><th>Generation</th><th>Plain code</th></tr></thead>
          <tbody>
            <tr><td>Topic map</td><td>—</td><td>Reads syllabus, extracts topics; maps past-paper questions</td><td>Exam weight = share of questions per topic</td></tr>
            <tr><td>Quiz</td><td>Top passages per topic from the student's notes</td><td>Writes questions using ONLY those passages</td><td>Rejects questions citing a passage that wasn't retrieved</td></tr>
            <tr><td>Answer check</td><td>Uses the cited passage</td><td>Explains why an answer is wrong</td><td>Right/wrong is decided by code</td></tr>
            <tr><td>Gap report</td><td>—</td><td>Writes the one-line reason</td><td>Mastery %, weak/medium/strong, recency weighting</td></tr>
            <tr><td>Revision plan</td><td>Finds the sections to re-read</td><td>—</td><td>Priority = weakness × exam importance; time split</td></tr>
            <tr><td>Explain topic</td><td>Top passages for the question</td><td>Answers ONLY from them, or says “not found”</td><td>Citation check</td></tr>
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Guardrails against made-up answers</h2>
        <ul>
          <li>A similarity threshold: if nothing relevant is found, no question or answer is produced.</li>
          <li>Every question and answer carries a citation to the source file and section.</li>
          <li>Citations are verified in code against the retrieved passages.</li>
          <li>Scores and weak/strong ratings are computed by code, so personalization is measurable, not vague.</li>
        </ul>
      </section>
    </div>
  );
}
