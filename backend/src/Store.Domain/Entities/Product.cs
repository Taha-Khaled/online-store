namespace Store.Domain.Entities;

public class Product
{
    public Product(
        int categoryId,
        string name,
        string slug,
        string description,
        decimal price,
        bool isActive,
        bool isFeatured,
        DateTime createdAt)
    {
        CategoryId = categoryId;
        Name = name;
        Slug = slug;
        Description = description;
        Price = price;
        IsActive = isActive;
        IsFeatured = isFeatured;
        CreatedAt = createdAt;
    }

    public int Id { get; private set; }
    public int CategoryId { get; private set; }
    public string Name { get; private set; }
    public string Slug { get; private set; }
    public string Description { get; private set; }
    public decimal Price { get; private set; }
    public bool IsActive { get; private set; }
    public bool IsFeatured { get; private set; }
    public DateTime CreatedAt { get; private set; }

    public Category Category { get; private set; } = null!;
    public ICollection<ProductVariant> Variants { get; private set; } = new List<ProductVariant>();
    public ICollection<ProductImage> Images { get; private set; } = new List<ProductImage>();

    /// <summary>
    /// The only way to create a product through the admin: always inactive until it has a variant
    /// and an image (data-model.md "Changed: Product"). The constructor stays for seed data.
    /// </summary>
    public static Product Create(
        int categoryId,
        string name,
        string slug,
        string description,
        decimal price,
        bool isFeatured,
        DateTime now)
    {
        EnsureValidDetails(name, slug, price);
        return new Product(categoryId, name, slug, description, price, isActive: false, isFeatured, now);
    }

    /// <summary>Changes the editable details; never the active flag or the created date.</summary>
    public void UpdateDetails(int categoryId, string name, string slug, string description, decimal price, bool isFeatured)
    {
        EnsureValidDetails(name, slug, price);
        CategoryId = categoryId;
        Name = name;
        Slug = slug;
        Description = description;
        Price = price;
        IsFeatured = isFeatured;
    }

    /// <summary>Shows the product in the public catalog. Readiness (a variant and an image) is checked by the caller.</summary>
    public void Activate() => IsActive = true;

    /// <summary>Hides the product from the public catalog; it is never deleted (constitution V).</summary>
    public void Deactivate() => IsActive = false;

    private static void EnsureValidDetails(string name, string slug, decimal price)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainException("A product needs a name.");
        }

        if (string.IsNullOrWhiteSpace(slug))
        {
            throw new DomainException("A product needs a slug.");
        }

        if (price <= 0)
        {
            throw new DomainException("A product's price must be greater than 0.");
        }
    }
}
