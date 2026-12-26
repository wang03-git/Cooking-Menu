// Both hostnames use the existing Worker's assets and the same Kitchen object.
export default {
  fetch(request,env){return env.APP.fetch(request)}
}
