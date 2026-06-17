from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import os

# Single shared Limiter instance. Defaults to in-memory storage, which is
# fine for a single-process deployment. For multi-instance production
# deployments behind a load balancer, set RATELIMIT_STORAGE_URI to a shared
# Redis instance so limits are enforced consistently across all processes.
limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=os.getenv("RATELIMIT_STORAGE_URI", "memory://"),
)
