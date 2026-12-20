using System;
using System.IO;
using System.Security.Cryptography;

// Only a random data key crosses the private pipe. Tokens never go on the command line.
class DashboardKey {
    static int Main() {
        try {
            var bytes = Convert.FromBase64String(Console.ReadLine());
            var scope = DataProtectionScope.CurrentUser;
            var result = bytes.Length == 32
                ? ProtectedData.Protect(bytes, null, scope)
                : ProtectedData.Unprotect(bytes, null, scope);
            Console.WriteLine(Convert.ToBase64String(result));
            return 0;
        } catch { return 1; }
    }
}
